import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { FlagsmithAdmin, flagRow, go, openApp, openToolbar, pageTitle, panel, tab } from './support';

// Security, robustness and accessibility.

test.describe('security', () => {
  test('flag values from Flagsmith are shown as text, never run as HTML', async ({ page }) => {
    const admin = new FlagsmithAdmin();
    const payload = '<img src=x onerror="window.__fstXss=1">';
    const restore = await admin.setFlag('announcement_bar', { value: payload });
    try {
      await openToolbar(page);
      await expect(flagRow(page, 'announcement_bar').locator('.fst-flag-value')).toHaveText(payload);
      await expect(page.locator('.announcement')).toContainText(payload);
      expect(await page.evaluate(() => (window as any).__fstXss)).toBeUndefined();
      const injected = await page.evaluate(() => document.querySelector('div[data-flagsmith-toolbar]')!.shadowRoot!.querySelectorAll('img').length);
      expect(injected).toBe(0);
    } finally {
      await restore();
    }
  });

  test('a value you type is applied as text', async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'announcement_bar').locator('.fst-flag-summary').click();
    await panel(page).getByLabel('Value, just for you').fill('<b onmouseover=alert(1)>Hi</b>');
    await panel(page).getByRole('button', { name: 'Apply' }).click();
    await expect(page.locator('.announcement')).toContainText('<b onmouseover=alert(1)>Hi</b>');
  });

  test('a broken JSON value never breaks the page', async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'kpi_cards').locator('.fst-flag-summary').click();
    await panel(page).getByLabel('Value, just for you').fill('{ not json');
    await panel(page).getByRole('button', { name: 'Apply' }).click();
    await expect(page.locator('.kpi-label')).toHaveCount(4);
  });

  test('a tampered preview link is ignored', async ({ page }) => {
    await page.goto('/#flagsmith-toolbar=not-really-base64!!');
    await expect(pageTitle(page)).toHaveText('Overview');
    await expect(page.locator('.fst-banner')).toHaveCount(0);
  });

  test('garbage in saved state does not break the toolbar', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('flagsmith-toolbar', JSON.stringify({ overrides: 'oops', persona: 42, tab: 'nope', open: 'yes' }));
    });
    await openApp(page);
    await page.locator('.fst-launcher').click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.fst-flag')).toHaveCount(29);
    await expect(page.locator('.fst-banner')).toHaveCount(0);
  });

  test('works on a page with a strict Content-Security-Policy', async ({ page }) => {
    // style-src 'self' blocks inline <style> elements; the toolbar uses a constructed stylesheet instead.
    await page.route('/', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': "style-src 'self'" } });
    });
    await page.goto('/');
    const launcher = page.locator('.fst-launcher');
    await expect(launcher).toBeVisible();
    expect(await launcher.evaluate((element) => getComputedStyle(element).position)).toBe('fixed');
  });

  test('nothing secret is stored in the browser', async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'ai_insights').getByRole('switch').click();
    await page.waitForTimeout(400);
    const stored = await page.evaluate(() => window.localStorage.getItem('flagsmith-toolbar') ?? '');
    expect(stored).toContain('ai_insights');
    expect(stored).not.toMatch(/Token|password|ser\./i);
  });
});

test.describe('accessibility', () => {
  // The toolbar follows the system's light or dark mode, so each tab is checked in both.
  for (const [name, scheme] of ['Flags', 'View as', 'Compare', 'Share', 'Experiments'].flatMap((tabName) =>
    (['light', 'dark'] as const).map((colorScheme) => [tabName, colorScheme] as const),
  )) {
    test(`the ${name} tab has no serious accessibility problems (${scheme} mode)`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await openToolbar(page);
      await tab(page, name === 'Flags' ? /Flags/ : name).click();
      if (name === 'Compare') await expect(panel(page).locator('.fst-compare-summary')).toBeVisible();
      if (name === 'Flags') await panel(page).locator('.fst-setup-chip').click();
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.map((n) => JSON.stringify(n.target)).join(', ')}`);
      // Pulseboard is checked too: judges see both.
      expect(serious).toEqual([]);
    });
  }

  test("Pulseboard's dark theme has no serious accessibility problems on any page", async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'dark_mode').getByRole('switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    for (const name of ['Overview', 'Reports', 'Team', 'Billing', 'Settings'] as const) {
      await go(page, name);
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${name} · ${v.id}: ${v.nodes.map((n) => JSON.stringify(n.target)).join(', ')}`);
      expect(serious).toEqual([]);
    }
  });

  for (const path of ['/reports', '/team', '/billing', '/settings']) {
    test(`Pulseboard's ${path} page has no serious accessibility problems`, async ({ page }) => {
      await openApp(page, path);
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.map((n) => JSON.stringify(n.target)).join(', ')}`);
      expect(serious).toEqual([]);
    });
  }

  test('the whole panel works from the keyboard', async ({ page }) => {
    await openApp(page);
    await page.keyboard.press('Shift+F');
    await panel(page).getByRole('button', { name: 'Got it' }).focus();
    await page.keyboard.press('Enter');
    await tab(page, 'Compare').focus();
    await page.keyboard.press('Enter');
    await expect(tab(page, 'Compare')).toHaveAttribute('aria-selected', 'true');
    await tab(page, /Flags/).focus();
    await page.keyboard.press('Enter');
    await flagRow(page, 'ai_insights').getByRole('switch').focus();
    await page.keyboard.press('Space');
    await expect(flagRow(page, 'ai_insights').getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });
});
