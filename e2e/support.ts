import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page, type Request } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));

/** The values `pnpm seed` wrote for the demo. */
export function demoEnv() {
  const text = readFileSync(join(here, '..', 'examples', 'pulseboard', '.env.local'), 'utf8');
  const value = (name: string) => text.match(new RegExp(`^${name}=(.*)$`, 'm'))?.[1]?.trim() ?? '';
  return {
    api: value('VITE_FLAGSMITH_API'),
    environmentKey: value('VITE_FLAGSMITH_ENVIRONMENT_KEY'),
    dashboardUrl: value('VITE_FLAGSMITH_DASHBOARD_URL'),
    projectId: value('VITE_FLAGSMITH_PROJECT_ID'),
  };
}

/** The demo's users, as the toolbar's View as tab and Compare pickers name them. */
export const PRIYA = 'Priya Sharma · Lumen Labs';
export const KABIR = 'Kabir Mehta · Lumen Labs';
export const ASHA = 'Asha Rao · Beta tester';
export const MEERA = 'Meera · Enterprise · Germany';
export const ARJUN = 'Arjun · Free plan · US';
export const SIGNED_IN = 'aarav@brightpath.dev';

/** A small client for Flagsmith's admin API, used to change flags the way a teammate would in the dashboard. */
export class FlagsmithAdmin {
  private token = '';
  private readonly env = demoEnv();

  private async call<T = any>(method: string, path: string, body?: unknown): Promise<T> {
    if (!this.token && !path.startsWith('/auth/')) await this.login();
    const res = await fetch(`${this.env.api.replace(/\/$/, '')}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(this.token ? { Authorization: `Token ${this.token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path} failed with ${res.status}: ${text.slice(0, 200)}`);
    return (text ? JSON.parse(text) : null) as T;
  }

  async login(): Promise<void> {
    const { key } = await this.call<{ key: string }>('POST', '/auth/login/', {
      email: process.env.SEED_EMAIL ?? 'demo@pulseboard.local',
      password: process.env.SEED_PASSWORD ?? 'Pulseboard-Demo-2026!',
    });
    this.token = key;
  }

  async feature(name: string): Promise<{ id: number; name: string } | undefined> {
    const data = await this.call<{ results: Array<{ id: number; name: string }> }>('GET', `/projects/${this.env.projectId}/features/?search=${encodeURIComponent(name)}`);
    return data.results.find((feature) => feature.name === name);
  }

  async createFlag(name: string, enabled: boolean, value?: string): Promise<void> {
    await this.call('POST', `/projects/${this.env.projectId}/features/`, {
      name,
      project: Number(this.env.projectId),
      default_enabled: enabled,
      ...(value === undefined ? {} : { initial_value: value }),
    });
  }

  async deleteFlag(name: string): Promise<void> {
    const feature = await this.feature(name);
    if (feature) await this.call('DELETE', `/projects/${this.env.projectId}/features/${feature.id}/`);
  }

  /** Changes a flag's environment default, like editing it in the dashboard. Returns a function that restores it. */
  async setFlag(name: string, patch: { enabled?: boolean; value?: string | number }): Promise<() => Promise<void>> {
    const feature = await this.feature(name);
    if (!feature) throw new Error(`No flag ${name}`);
    const states = await this.call<Array<any> | { results: Array<any> }>('GET', `/environments/${this.env.environmentKey}/featurestates/?feature=${feature.id}`);
    const state = (Array.isArray(states) ? states : states.results).find((s) => !s.feature_segment && !s.identity);
    const before = { enabled: state.enabled, value: state.feature_state_value };
    const update = async (enabled: boolean, value: unknown) =>
      this.call('PATCH', `/environments/${this.env.environmentKey}/featurestates/${state.id}/`, {
        enabled,
        feature_state_value: value === undefined ? null : value,
      });
    await update(patch.enabled ?? before.enabled, patch.value ?? before.value);
    return async () => {
      await update(before.enabled, before.value);
    };
  }

  async identities(query: string): Promise<string[]> {
    const data = await this.call<{ results: Array<{ identifier: string }> }>('GET', `/environments/${this.env.environmentKey}/identities/?q=${encodeURIComponent(query)}`);
    return data.results.map((identity) => identity.identifier);
  }
}

export const panel = (page: Page) => page.locator('.fst-panel');
export const tab = (page: Page, name: string | RegExp) => panel(page).getByRole('tab', { name });
export const flagRow = (page: Page, key: string) => panel(page).locator('.fst-flag', { has: page.locator(`code:text-is("${key}")`) });
export const pageTitle = (page: Page) => page.locator('.page-title');
export const filter = (page: Page, name: 'All' | 'On this page' | 'Changed') => panel(page).getByRole('button', { name: new RegExp(`^${name}`) });

/** Opens Pulseboard and waits for Flagsmith's flags (the app shows a splash until then). */
export async function openApp(page: Page, path = '/'): Promise<void> {
  await page.goto(path);
  await expect(pageTitle(page)).toBeVisible();
}

/** Opens Pulseboard, opens the toolbar and dismisses the welcome card. */
export async function openToolbar(page: Page, path = '/'): Promise<void> {
  await openApp(page, path);
  await page.locator('.fst-launcher').click();
  await expect(panel(page)).toBeVisible();
  const welcome = panel(page).getByRole('button', { name: 'Got it' });
  if (await welcome.isVisible()) await welcome.click();
}

/** Moves to another page inside the app, the way a user would: no reload. */
export async function go(page: Page, name: 'Overview' | 'Reports' | 'Team' | 'Billing' | 'Settings'): Promise<void> {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();
  await expect(pageTitle(page)).toHaveText(name);
}

export async function viewAs(page: Page, persona: string): Promise<void> {
  await tab(page, 'View as').click();
  await panel(page).locator('.fst-persona', { hasText: persona }).getByRole('button', { name: 'View as' }).click();
  await expect(page.locator('.fst-banner')).toContainText(`Viewing as ${persona}`);
}

/** Every Experimentation event batch the page sends, parsed. */
export function watchEvents(page: Page) {
  const batches: Array<Array<{ event: string; identifier: string | null; feature_name: string | null; value: unknown }>> = [];
  page.on('request', (request: Request) => {
    if (request.method() === 'POST' && /\/v1\/events\/?$/.test(new URL(request.url()).pathname)) {
      try {
        batches.push(JSON.parse(request.postData() ?? '{}').events ?? []);
      } catch {
        batches.push([]);
      }
    }
  });
  return {
    all: () => batches.flat(),
    /** Asks the SDK to send buffered events now, instead of waiting for its timer. */
    flush: (target: Page = page) => target.evaluate(() => (window as any).flagsmith?.flushEvents?.()),
  };
}

export async function textOf(locator: Locator): Promise<string> {
  return (await locator.innerText()).replace(/\s+/g, ' ').trim();
}
