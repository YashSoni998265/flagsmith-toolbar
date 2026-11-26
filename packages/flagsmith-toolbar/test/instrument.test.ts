import { createFlagsmithInstance } from '@flagsmith/flagsmith';
import { describe, expect, it, vi } from 'vitest';
import { instrument } from '../src/instrument';
import type { FlagsmithLike } from '../src/types';

// These tests run against the real @flagsmith/flagsmith SDK, with fetching turned off.
async function sdkWithFlags() {
  const flagsmith = createFlagsmithInstance();
  const hooks = { onServerFlags: vi.fn(), onRead: vi.fn(), onEvent: vi.fn(), holdBack: vi.fn(() => false) };
  // Instrument before init, the way an app would: the toolbar is set up first.
  const instrumentation = instrument(flagsmith as unknown as FlagsmithLike, hooks);
  await flagsmith.init({
    environmentID: 'test-environment',
    preventFetch: true,
    defaultFlags: {
      new_checkout: { enabled: false, value: null },
      hero_headline: { enabled: true, value: 'Fresh chai' },
    },
  });
  return { flagsmith, hooks, instrumentation };
}

describe('instrument', () => {
  it('sees the flags the SDK loads', async () => {
    const { hooks, instrumentation } = await sdkWithFlags();
    expect(hooks.onServerFlags).toHaveBeenCalled();
    expect(instrumentation.serverFlags().hero_headline).toMatchObject({ enabled: true, value: 'Fresh chai' });
  });

  it('makes hasFeature, getValue and getAllFlags return your changes', async () => {
    const { flagsmith, instrumentation } = await sdkWithFlags();
    expect(flagsmith.hasFeature('new_checkout')).toBe(false);

    instrumentation.setOverrides({ new_checkout: { enabled: true }, hero_headline: { value: 'Preview headline' } });

    expect(flagsmith.hasFeature('new_checkout')).toBe(true);
    expect(flagsmith.getValue('hero_headline')).toBe('Preview headline');
    expect(flagsmith.getAllFlags().new_checkout?.reason).toBe('TOOLBAR_OVERRIDE');
    // The real flags are untouched.
    expect(instrumentation.serverFlags().new_checkout?.enabled).toBe(false);
  });

  it('records which flags the app reads', async () => {
    const { flagsmith, hooks } = await sdkWithFlags();
    flagsmith.hasFeature('new_checkout');
    flagsmith.getValue('Hero Headline');
    expect(hooks.onRead).toHaveBeenCalledWith('new_checkout');
    expect(hooks.onRead).toHaveBeenCalledWith('hero_headline');
  });

  it('wakes up the app when you change a flag', async () => {
    const { flagsmith, instrumentation } = await sdkWithFlags();
    const trigger = vi.fn();
    (flagsmith as unknown as { _trigger: () => void })._trigger = trigger;
    instrumentation.notifyApp(['new_checkout']);
    expect(trigger).toHaveBeenCalledTimes(1);
  });

  it('keeps new flags from Flagsmith flowing in while overrides are on', async () => {
    const { flagsmith, instrumentation } = await sdkWithFlags();
    instrumentation.setOverrides({ new_checkout: { enabled: true } });
    flagsmith.setState({ ...flagsmith.getState(), flags: { new_checkout: { enabled: false, value: 'v2' }, dark_mode: { enabled: true, value: null } } });
    expect(flagsmith.hasFeature('dark_mode')).toBe(true);
    expect(flagsmith.getValue('new_checkout')).toBe('v2');
    expect(flagsmith.hasFeature('new_checkout')).toBe(true);
  });

  it('puts the SDK back exactly as it was', async () => {
    const { flagsmith, instrumentation, hooks } = await sdkWithFlags();
    instrumentation.setOverrides({ new_checkout: { enabled: true } });
    instrumentation.restore();
    hooks.onRead.mockClear();
    expect(flagsmith.hasFeature('new_checkout')).toBe(false);
    expect(hooks.onRead).not.toHaveBeenCalled();
  });

  it('marks events as not sent when the SDK was started without enableEvents', async () => {
    const { flagsmith, hooks } = await sdkWithFlags();
    flagsmith.trackEvent('subscribe_clicked', { value: 'annual' });
    expect(hooks.onEvent).toHaveBeenCalledWith(expect.objectContaining({ kind: 'event', name: 'subscribe_clicked', value: 'annual', status: 'off' }));
  });
});

// A Flagsmith API stand-in: one identity in a running experiment, and an events endpoint.
function fakeFlagsmithApi() {
  const posted: Array<{ url: string; body: string }> = [];
  const fetch = vi.fn(async (url: string, options: { method?: string; body?: string } = {}) => {
    if (url.includes('/v1/events')) {
      posted.push({ url, body: String(options.body) });
      return { ok: true, status: 202, headers: { get: () => null }, text: async () => '' };
    }
    const body = {
      identifier: 'kabir',
      traits: [],
      flags: [
        {
          enabled: true,
          feature_state_value: 'annual_first',
          reason: 'SPLIT; weight=50.0',
          feature: { id: 4, name: 'pricing_layout' },
          metadata: { experiment: { id: 1, name: 'Annual plan first', in_experiment: true } },
        },
      ],
    };
    return { ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify(body) };
  });
  return { fetch, posted };
}

async function sdkInExperiment(holdBack: boolean) {
  const api = fakeFlagsmithApi();
  const flagsmith = createFlagsmithInstance();
  const hooks = { onServerFlags: vi.fn(), onRead: vi.fn(), onEvent: vi.fn(), holdBack: vi.fn(() => holdBack) };
  instrument(flagsmith as unknown as FlagsmithLike, hooks);
  await flagsmith.init({
    environmentID: 'test-environment',
    identity: 'kabir',
    fetch: api.fetch as never,
    enableEvents: true,
    eventProcessorConfig: { eventsApiUrl: 'http://events.test/', flushInterval: 60_000 },
  });
  return { flagsmith, hooks, posted: api.posted };
}

describe('instrument with Experimentation', () => {
  it('sees the experiment Flagsmith put the user in', async () => {
    const { flagsmith } = await sdkInExperiment(false);
    expect(flagsmith.getAllFlags().pricing_layout?.experiment).toEqual({ id: 1, name: 'Annual plan first', inExperiment: true });
  });

  it('records and sends the exposure from getExperimentFlag', async () => {
    const { flagsmith, hooks, posted } = await sdkInExperiment(false);
    flagsmith.getExperimentFlag('pricing_layout');
    expect(hooks.onRead).toHaveBeenCalledWith('pricing_layout');
    expect(hooks.onEvent).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'exposure', key: 'pricing_layout', identifier: 'kabir', status: 'sent' }),
    );
    await flagsmith.flushEvents();
    expect(posted).toHaveLength(1);
    expect(posted[0]!.url).toBe('http://events.test/v1/events');
    expect(posted[0]!.body).toContain('$flag_exposure');
  });

  it('holds exposures and conversions back while you preview, so they never reach Flagsmith', async () => {
    const { flagsmith, hooks, posted } = await sdkInExperiment(true);
    flagsmith.getExperimentFlag('pricing_layout');
    flagsmith.trackEvent('subscribe_clicked', { value: 'annual' });
    expect(hooks.onEvent).toHaveBeenCalledWith(expect.objectContaining({ kind: 'exposure', status: 'held' }));
    expect(hooks.onEvent).toHaveBeenCalledWith(expect.objectContaining({ kind: 'event', name: 'subscribe_clicked', status: 'held' }));
    await flagsmith.flushEvents();
    expect(posted).toHaveLength(0);
  });

  it('still returns the flag to the app while holding its exposure back', async () => {
    const { flagsmith } = await sdkInExperiment(true);
    expect(flagsmith.getExperimentFlag('pricing_layout')).toMatchObject({ value: 'annual_first' });
  });
});

