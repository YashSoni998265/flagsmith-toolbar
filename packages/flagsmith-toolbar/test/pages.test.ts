// @vitest-environment happy-dom
import { createFlagsmithInstance } from '@flagsmith/flagsmith';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToolbarController } from '../src/controller';
import { EXPOSURE_GRACE_MS } from '../src/experiments';
import { pageKey } from '../src/pages';
import type { FlagsmithLike } from '../src/types';

// Page awareness, against the real @flagsmith/flagsmith SDK talking to a fake Flagsmith API.

function fakeFetch() {
  const response = (status: number, body: unknown) => ({
    ok: status < 400,
    status,
    headers: { get: () => null },
    text: async () => JSON.stringify(body),
    json: async () => body,
  });
  const flag = (name: string, id: number, value: string | null, extra: Record<string, unknown> = {}) => ({
    enabled: true,
    feature_state_value: value,
    reason: 'STATIC',
    feature: { id, name },
    ...extra,
  });
  return vi.fn(async (url: string) => {
    if (url.includes('/v1/events')) return response(202, { accepted: 1 });
    return response(200, {
      identifier: 'kabir',
      traits: [],
      flags: [
        flag('ai_insights', 1, null),
        flag('seat_limit', 2, '25'),
        flag('pricing_layout', 3, 'monthly_first', {
          reason: 'SPLIT; weight=50.0',
          metadata: { experiment: { id: 1, name: 'Annual plan first', in_experiment: true } },
        }),
      ],
    });
  });
}

const controllers: ToolbarController[] = [];

async function setup() {
  const flagsmith = createFlagsmithInstance();
  const controller = new ToolbarController(flagsmith as unknown as FlagsmithLike);
  controllers.push(controller);
  await flagsmith.init({
    environmentID: 'test-environment',
    api: 'http://flagsmith.test/api/v1/',
    identity: 'kabir',
    fetch: fakeFetch() as never,
    enableEvents: true,
    eventProcessorConfig: { eventsApiUrl: 'http://events.test/', flushInterval: 60_000 },
  });
  const state = () => controller.store.get();
  return { flagsmith, controller, state };
}

/** Reads are batched into the store a microtask later. */
const settle = () => Promise.resolve();

beforeEach(() => {
  window.localStorage.clear();
  History.prototype.replaceState.call(window.history, null, '', '/');
});

afterEach(() => {
  for (const controller of controllers.splice(0)) controller.destroy();
  vi.restoreAllMocks();
});

describe('pageKey', () => {
  it('is the path, plus the hash only when a hash router uses it', () => {
    expect(pageKey({ pathname: '/reports', hash: '' })).toBe('/reports');
    expect(pageKey({ pathname: '/', hash: '#pricing' })).toBe('/');
    expect(pageKey({ pathname: '/', hash: '#/settings' })).toBe('/#/settings');
  });
});

describe('moving between pages', () => {
  it('starts "on this page" over on a new page, and remembers where each flag was read', async () => {
    const { flagsmith, state } = await setup();
    flagsmith.getValue('seat_limit');
    await settle();
    expect(state().page).toBe('/');
    expect(Object.keys(state().reads)).toEqual(['seat_limit']);

    window.history.pushState(null, '', '/team?invite=1');
    expect(state().page).toBe('/team');
    expect(state().reads).toEqual({});

    flagsmith.hasFeature('ai_insights');
    flagsmith.getValue('seat_limit');
    await settle();
    expect(Object.keys(state().reads).sort()).toEqual(['ai_insights', 'seat_limit']);
    expect(state().seenOn).toEqual({ seat_limit: ['/', '/team'], ai_insights: ['/team'] });
  });

  it('counts reads made just before the change towards the page they happened on', async () => {
    const { flagsmith, state } = await setup();
    flagsmith.getValue('seat_limit');
    // The router moves on before the batched reads reach the store.
    window.history.pushState(null, '', '/billing');
    await settle();
    expect(state().seenOn).toEqual({ seat_limit: ['/'] });
    expect(state().reads).toEqual({});
  });

  it('stays on the same page when replaceState keeps the path', async () => {
    const { flagsmith, state } = await setup();
    flagsmith.getValue('seat_limit');
    await settle();
    window.history.replaceState({ scroll: 120 }, '', '/?range=90d');
    window.history.pushState(null, '', '/#pricing');
    expect(state().page).toBe('/');
    expect(Object.keys(state().reads)).toEqual(['seat_limit']);
  });

  it('follows hash routers', async () => {
    const { state } = await setup();
    window.history.pushState(null, '', '/#/settings');
    expect(state().page).toBe('/#/settings');
  });

  it('notices the back and forward buttons', async () => {
    const { flagsmith, state } = await setup();
    flagsmith.getValue('seat_limit');
    await settle();
    // What the browser does on Back: the URL changes without pushState, then popstate fires.
    History.prototype.pushState.call(window.history, null, '', '/reports');
    window.dispatchEvent(new Event('popstate'));
    expect(state().page).toBe('/reports');
    expect(state().reads).toEqual({});
  });

  it('puts history back as it was when destroyed', async () => {
    const before = { push: window.history.pushState, replace: window.history.replaceState };
    const { controller, state } = await setup();
    expect(window.history.pushState).not.toBe(before.push);
    controller.destroy();
    expect(window.history.pushState).toBe(before.push);
    expect(window.history.replaceState).toBe(before.replace);
    window.history.pushState(null, '', '/team');
    window.dispatchEvent(new Event('popstate'));
    expect(state().page).toBe('/');
  });
});

describe('checks across pages', () => {
  it('still reports a missing flag read on a page you have left, and names that page', async () => {
    const { flagsmith, controller } = await setup();
    flagsmith.hasFeature('weekly_digest');
    await settle();
    window.history.pushState(null, '', '/reports');
    const issue = controller.setupIssues().find((item) => item.id === 'unknown-flag:weekly_digest');
    expect(issue?.title).toBe('This app reads "weekly_digest" (on /), which isn\'t in Flagsmith');
  });

  it('gives a page that reads an experiment flag time to record its exposure', async () => {
    const { flagsmith, controller } = await setup();
    let now = Date.now();
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    const state = () => controller.experiments()[0]!.state;

    // The first page shows the variant but never records an exposure: rightly "missing".
    flagsmith.getValue('pricing_layout');
    await settle();
    now += EXPOSURE_GRACE_MS * 4;
    expect(state()).toBe('missing');

    // The next page reads it again. Its read is new, so it isn't "missing" straight away.
    window.history.pushState(null, '', '/billing');
    expect(state()).toBe('not-read');
    flagsmith.getValue('pricing_layout');
    await settle();
    expect(state()).toBe('waiting');
    flagsmith.getExperimentFlag('pricing_layout');
    expect(state()).toBe('recorded');
  });
});
