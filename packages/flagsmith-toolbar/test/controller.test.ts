// @vitest-environment happy-dom
import { createFlagsmithInstance } from '@flagsmith/flagsmith';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToolbarController } from '../src/controller';
import { destroy, init } from '../src/index';
import type { FlagsmithLike, Persona } from '../src/types';

// Controller tests against the real @flagsmith/flagsmith SDK, talking to a fake Flagsmith API.

const PRIYA: Persona = { name: 'Priya', traits: { country: 'IN', plan: 'pro' } };

type Variant = 'monthly_first' | 'annual_first';

function fakeApi(variants: Record<string, Variant>) {
  const posted: Array<{ event: string; identifier: string | null }> = [];
  const gates = new Map<string, { promise: Promise<void>; release: () => void }>();
  let failNext = false;

  const response = (status: number, body: unknown) => ({
    ok: status < 400,
    status,
    headers: { get: () => null },
    text: async () => (body === undefined ? '' : JSON.stringify(body)),
    json: async () => body,
  });
  const flag = (name: string, id: number, value: string, extra: Record<string, unknown> = {}) => ({
    enabled: true,
    feature_state_value: value,
    reason: 'STATIC',
    feature: { id, name },
    ...extra,
  });
  const identityFlags = (identifier: string) => [
    flag('pricing_layout', 4, variants[identifier] ?? 'monthly_first', {
      reason: 'SPLIT; weight=50.0',
      metadata: { experiment: { id: 1, name: 'Annual plan first', in_experiment: true } },
    }),
    flag('hero_headline', 1, 'Fresh chai'),
  ];

  const fetch = vi.fn(async (url: string, options: { body?: string } = {}) => {
    if (url.includes('/v1/events')) {
      posted.push(...(JSON.parse(String(options.body)).events as typeof posted));
      return response(202, { accepted: 1 });
    }
    if (failNext) {
      failNext = false;
      throw new Error('Failed to fetch');
    }
    if (url.endsWith('/flags/')) return response(200, [flag('pricing_layout', 4, 'monthly_first'), flag('hero_headline', 1, 'Fresh chai')]);
    const identifier = url.includes('identifier=')
      ? decodeURIComponent(url.split('identifier=')[1]!.split('&')[0]!)
      : (JSON.parse(String(options.body)).identifier as string);
    await gates.get(identifier)?.promise;
    return response(200, { identifier, traits: [], flags: identityFlags(identifier) });
  });

  return {
    fetch,
    posted,
    exposures: (identifier: string) => posted.filter((e) => e.event === '$flag_exposure' && e.identifier === identifier),
    set(identifier: string, variant: Variant) {
      variants[identifier] = variant;
    },
    /** Holds Flagsmith's next answers for this identifier until released. */
    hold(identifier: string) {
      let release = () => {};
      const promise = new Promise<void>((resolve) => (release = resolve));
      gates.set(identifier, { promise, release });
      return () => {
        gates.delete(identifier);
        release();
      };
    },
    failNext() {
      failNext = true;
    },
  };
}

async function setup({ identity = 'kabir' as string | null, variants = {} as Record<string, Variant> } = {}) {
  const api = fakeApi({ kabir: 'monthly_first', 'toolbar-preview-priya': 'annual_first', ...variants });
  const flagsmith = createFlagsmithInstance();
  const controller = new ToolbarController(flagsmith as unknown as FlagsmithLike, { personas: [PRIYA] });
  await flagsmith.init({
    environmentID: 'test-environment',
    api: 'http://flagsmith.test/api/v1/',
    ...(identity ? { identity } : {}),
    fetch: api.fetch as never,
    enableEvents: true,
    eventProcessorConfig: { eventsApiUrl: 'http://events.test/', flushInterval: 60_000 },
  });
  const lastEvent = () => controller.store.get().events[0];
  return { api, flagsmith, controller, lastEvent };
}

beforeEach(() => window.localStorage.clear());
afterEach(() => destroy());

describe('holding events back', () => {
  it('keeps holding them while switching back to your own user', async () => {
    const { api, flagsmith, controller, lastEvent } = await setup();
    await controller.viewAs(PRIYA);
    expect(flagsmith.getValue('pricing_layout')).toBe('annual_first');

    const release = api.hold('kabir');
    const leaving = controller.backToMe();
    // The SDK already says "kabir" but still has Priya's flags. The app re-renders and asks again:
    expect(flagsmith.getContext().identity?.identifier).toBe('kabir');
    flagsmith.getExperimentFlag('pricing_layout');
    expect(lastEvent()).toMatchObject({ kind: 'exposure', identifier: 'kabir', status: 'held' });
    expect(controller.isPreviewing()).toBe(true);

    release();
    await leaving;
    expect(controller.isPreviewing()).toBe(false);
    expect(flagsmith.getValue('pricing_layout')).toBe('monthly_first');
    flagsmith.getExperimentFlag('pricing_layout');
    expect(lastEvent()).toMatchObject({ identifier: 'kabir', status: 'sent' });

    await flagsmith.flushEvents();
    expect(api.exposures('kabir')).toHaveLength(1);
    expect(api.exposures('toolbar-preview-priya')).toHaveLength(0);
  });

  it('keeps the preview on, and events held, if switching back fails', async () => {
    const { api, controller } = await setup();
    await controller.viewAs(PRIYA);
    api.failNext();
    await controller.backToMe();
    expect(controller.store.get().persona?.name).toBe('Priya');
    expect(controller.store.get().personaError).toContain('could not switch back');
    expect(controller.isPreviewing()).toBe(true);
  });

  it('exit preview switches users first, then drops your changes', async () => {
    const { flagsmith, controller } = await setup();
    await controller.viewAs(PRIYA);
    controller.setEnabled('hero_headline', false);
    await controller.exitPreview();
    expect(controller.isPreviewing()).toBe(false);
    expect(flagsmith.hasFeature('hero_headline')).toBe(true);
    expect(flagsmith.getContext().identity?.identifier).toBe('kabir');
  });
});

describe('when the app switches users itself', () => {
  it('ends the preview, and the app\'s user wins', async () => {
    const { flagsmith, controller } = await setup({ identity: null });
    await controller.viewAs(PRIYA);
    await flagsmith.identify('kabir');
    expect(controller.store.get().persona).toBeNull();
    expect(controller.isPreviewing()).toBe(false);
    // Nothing to restore later: the app's own user is already in place.
    await controller.backToMe();
    expect(flagsmith.getContext().identity?.identifier).toBe('kabir');
  });

  it('keeps the preview when the app only adds traits to the previewed user', async () => {
    const { flagsmith, controller } = await setup();
    await controller.viewAs(PRIYA);
    const context = flagsmith.getContext();
    await flagsmith.setContext({ ...context, identity: { ...context.identity!, traits: { ...context.identity!.traits, visits: { value: 3 } } } });
    expect(controller.store.get().persona?.name).toBe('Priya');
  });
});

describe('refresh', () => {
  it('highlights only the flags that changed in Flagsmith', async () => {
    const { api, controller } = await setup();
    api.set('kabir', 'annual_first');
    await controller.refresh();
    expect(Object.keys(controller.store.get().changedInFlagsmith)).toEqual(['pricing_layout']);
    expect(controller.store.get().refreshStatus).toBe('updated');
  });

  it('does not count a user switch as a change in Flagsmith', async () => {
    const { controller } = await setup();
    await controller.viewAs(PRIYA);
    expect(controller.store.get().changedInFlagsmith).toEqual({});
    await controller.refresh();
    expect(controller.store.get().refreshStatus).toBe('unchanged');
  });

  it('leaves the SDK in a sane state when Flagsmith is unreachable', async () => {
    const { api, flagsmith, controller } = await setup();
    api.failNext();
    await controller.refresh();
    expect(controller.store.get().refreshStatus).toBe('error');
    expect(flagsmith.loadingState?.isFetching).toBe(false);
  });
});

describe('experiments', () => {
  it('reports a recorded exposure for the user the flags belong to', async () => {
    const { flagsmith, controller } = await setup();
    flagsmith.getValue('pricing_layout');
    flagsmith.getExperimentFlag('pricing_layout');
    expect(controller.experiments()).toEqual([expect.objectContaining({ key: 'pricing_layout', state: 'recorded' })]);
  });

  it('says "previewing", not "missing", while you preview', async () => {
    const { flagsmith, controller } = await setup();
    controller.setEnabled('pricing_layout', false);
    flagsmith.getValue('pricing_layout');
    await Promise.resolve(); // reads are batched into the store a microtask later
    expect(controller.experiments()[0]!.state).toBe('previewing');
  });
});

describe('compare', () => {
  it('uses the latest picks when changed quickly in a row', async () => {
    const { api, controller } = await setup();
    vi.stubGlobal('fetch', api.fetch);
    const first = controller.pickCompare('a', 'anonymous');
    const second = controller.pickCompare('b', 'persona:0');
    expect(controller.store.get()).toMatchObject({ compareA: 'anonymous', compareB: 'persona:0' });
    await Promise.all([first, second]);
    const result = controller.store.get().compareResult!;
    expect(result.a.pricing_layout?.value).toBe('monthly_first');
    expect(result.b.pricing_layout?.value).toBe('annual_first');
    vi.unstubAllGlobals();
  });
});

describe('init', () => {
  it('never lets broken saved state stop the app', async () => {
    window.localStorage.setItem('flagsmith-toolbar', JSON.stringify({ overrides: 'oops', persona: 42, tab: 'nope' }));
    const flagsmith = createFlagsmithInstance();
    expect(() => init(flagsmith as unknown as FlagsmithLike)).not.toThrow();
    expect(document.querySelector('div[data-flagsmith-toolbar]')).not.toBeNull();
  });

  it('logs instead of throwing when the SDK is not usable', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const broken = {
      getContext: () => {
        throw new Error('not an SDK');
      },
    } as unknown as FlagsmithLike;
    expect(() => init(broken)).not.toThrow();
    expect(error).toHaveBeenCalledWith('[flagsmith-toolbar] could not start', expect.any(Error));
    error.mockRestore();
  });
});
