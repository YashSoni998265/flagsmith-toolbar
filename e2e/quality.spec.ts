import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { FlagsmithAdmin, flagRow, headline, openShop, openToolbar, panel, tab } from './support';

// Security, robustness and accessibility.

test.describe('security', () => {
  test('flag values from Flagsmith are shown as text, never run as HTML', async ({ page }) => {
    const admin = new FlagsmithAdmin();
    const payload = '<img src=x onerror="window.__fstXss=1">';
    const restore = await admin.setFlag('chai_of_the_day', { value: payload });
    try {
      await openToolbar(page);
      await expect(flagRow(page, 'chai_of_the_day').locator('.fst-flag-value')).toHaveText(payload);
      expect(await page.evaluate(() => (window as any).__fstXss)).toBeUndefined();
      const injected = await page.evaluate(() => document.querySelector('div[data-flagsmith-toolbar]')!.shadowRoot!.querySelectorAll('img').length);
      expect(injected).toBe(0);
    } finally {
      await restore();
    }
  });

  test('a value you type is applied as text', async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'hero_headline').locator('.fst-flag-summary').click();
    await panel(page).getByLabel('Value, just for you').fill('<b onmouseover=alert(1)>Hi</b>');
    await panel(page).getByRole('button', { name: 'Apply' }).click();
    await expect(headline(page)).toHaveText('<b onmouseover=alert(1)>Hi</b>');
  });

  test('a tampered preview link is ignored', async ({ page }) => {
    await page.goto('/#flagsmith-toolbar=not-really-base64!!');
    await expect(headline(page)).toHaveText('Fresh chai, delivered in 20 minutes.');
    await expect(page.locator('.fst-banner')).toHaveCount(0);
  });

  test('garbage in saved state does not break the toolbar', async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('flagsmith-toolbar', JSON.stringify({ overrides: 'oops', persona: 42, tab: 'nope', open: 'yes' }));
    });
    await openShop(page);
    await page.locator('.fst-launcher').click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.fst-flag')).toHaveCount(6);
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
    await flagRow(page, 'new_checkout').getByRole('switch').click();
    await page.waitForTimeout(400);
    const stored = await page.evaluate(() => window.localStorage.getItem('flagsmith-toolbar') ?? '');
    expect(stored).toContain('new_checkout');
    expect(stored).not.toMatch(/Token|password|ser\./i);
  });
});

test.describe('accessibility', () => {
  for (const name of ['Flags', 'View as', 'Compare', 'Share', 'Experiments']) {
    test(`the ${name} tab has no serious accessibility problems`, async ({ page }) => {
      await openToolbar(page);
      await tab(page, name === 'Flags' ? /Flags/ : name).click();
      if (name === 'Compare') await expect(panel(page).locator('.fst-compare-summary')).toBeVisible();
      if (name === 'Flags') await panel(page).locator('.fst-setup-chip').click();
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => `${v.id}: ${v.nodes.map((n) => JSON.stringify(n.target)).join(', ')}`);
      // The demo shop is checked too: judges see both.
      expect(serious).toEqual([]);
    });
  }

  test('the whole panel works from the keyboard', async ({ page }) => {
    await openShop(page);
    await page.keyboard.press('Shift+F');
    await panel(page).getByRole('button', { name: 'Got it' }).focus();
    await page.keyboard.press('Enter');
    await tab(page, 'Compare').focus();
    await page.keyboard.press('Enter');
    await expect(tab(page, 'Compare')).toHaveAttribute('aria-selected', 'true');
    await tab(page, /Flags/).focus();
    await page.keyboard.press('Enter');
    await flagRow(page, 'new_checkout').getByRole('switch').focus();
    await page.keyboard.press('Space');
    await expect(flagRow(page, 'new_checkout').getByRole('switch')).toHaveAttribute('aria-checked', 'true');
  });
});
