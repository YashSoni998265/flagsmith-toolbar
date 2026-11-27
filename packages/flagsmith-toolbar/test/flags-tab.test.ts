// @vitest-environment happy-dom
import { createFlagsmithInstance } from '@flagsmith/flagsmith';
import { afterEach, expect, it, vi } from 'vitest';
import { destroy, init } from '../src/index';
import type { FlagsmithLike } from '../src/types';

// Renders the real panel and checks the flag list a page with many flags relies on.

const response = (body: unknown) => ({
  ok: true,
  status: 200,
  headers: { get: () => null },
  text: async () => JSON.stringify(body),
  json: async () => body,
});
const flag = (name: string, id: number, value: string | number | null) => ({
  enabled: true,
  feature_state_value: value,
  reason: 'STATIC',
  feature: { id, name },
});

afterEach(() => {
  destroy();
  window.localStorage.clear();
});

// Preact re-renders after the next animation frame, which happy-dom spaces out.
const eventually = (check: () => void) => vi.waitFor(check, { timeout: 2000, interval: 20 });

it('groups the flags, labels each kind and says which pages read a flag', async () => {
  History.prototype.replaceState.call(window.history, null, '', '/');
  window.localStorage.setItem('flagsmith-toolbar', JSON.stringify({ welcomeDismissed: true, open: true }));
  const flagsmith = createFlagsmithInstance();
  init(flagsmith as unknown as FlagsmithLike);
  await flagsmith.init({
    environmentID: 'test-environment',
    api: 'http://flagsmith.test/api/v1/',
    fetch: vi.fn(async () =>
      response([flag('seat_limit', 1, 25), flag('kpi_cards', 2, '["active_users"]'), flag('dark_mode', 3, null), flag('announcement_bar', 4, 'Hi')]),
    ) as never,
  });
  flagsmith.getValue('seat_limit');
  window.history.pushState(null, '', '/team');
  flagsmith.getValue('seat_limit');
  flagsmith.getValue('kpi_cards');

  const root = document.querySelector('div[data-flagsmith-toolbar]')!.shadowRoot!;
  const text = (selector: string) => [...root.querySelectorAll(selector)].map((element) => element.textContent?.trim());
  await eventually(() => expect(text('.fst-group-title')).toEqual(['On this page2', 'Other flags2']));
  expect(text('.fst-flag-name code')).toEqual(['kpi_cards', 'seat_limit', 'announcement_bar', 'dark_mode']);
  expect(text('.fst-type')).toEqual(['JSON', 'Number', 'Text', 'On/off']);

  // Open seat_limit: it was read on both pages.
  (root.querySelectorAll('.fst-flag-summary')[1] as HTMLButtonElement).click();
  await eventually(() => expect(text('.fst-pages')).toEqual(['Read on: /, /team']));
  // Open dark_mode, which nothing has read.
  (root.querySelectorAll('.fst-flag-summary')[3] as HTMLButtonElement).click();
  await eventually(() => expect(text('.fst-pages')).toEqual(['Not read on any page yet']));
});
