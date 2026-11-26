import { createFlagsmithInstance } from '@flagsmith/flagsmith';
import { describe, expect, it, vi } from 'vitest';
import { instrument } from '../src/instrument';
import type { FlagsmithLike } from '../src/types';

// These tests run against the real @flagsmith/flagsmith SDK, with fetching turned off.
async function sdkWithFlags() {
  const flagsmith = createFlagsmithInstance();
  const hooks = { onServerFlags: vi.fn(), onRead: vi.fn(), onEvent: vi.fn() };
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
});
