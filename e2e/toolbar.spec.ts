import { expect, test } from '@playwright/test';
import { flagRow, headline, openShop, openToolbar, panel, tab, textOf, viewAs } from './support';

// Functional tests: one per step of TESTING.md.

test.describe('opening the toolbar', () => {
  test('opens from the launcher, shows the instance and makes room for itself', async ({ page }) => {
    await openShop(page);
    await expect(headline(page)).toHaveText('Fresh chai, delivered in 20 minutes.');
    await page.locator('.fst-launcher').click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.fst-connection')).toContainText('Self-hosted Flagsmith · localhost:8100');
    await expect(panel(page).getByRole('tab')).toHaveText(['Flags (6)', 'View as', 'Compare', 'Share', 'Experiments']);
    expect(await page.evaluate(() => document.documentElement.style.paddingRight)).toBe('424px');
    await expect(panel(page).locator('.fst-welcome')).toBeVisible();
    await panel(page).getByRole('button', { name: 'Got it' }).click();
    await expect(panel(page).locator('.fst-welcome')).toHaveCount(0);
  });

  test('opens and closes with Shift+F and Esc, but not while typing', async ({ page }) => {
    await openShop(page);
    await page.keyboard.press('Shift+F');
    await expect(panel(page)).toBeVisible();
    await panel(page).getByRole('tab', { name: 'View as' }).click();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);
    await page.getByLabel('Delivery address').click();
    await page.keyboard.press('Shift+F');
    await expect(panel(page)).toHaveCount(0);
    await expect(page.getByLabel('Delivery address')).toHaveValue(/F$/);
  });
});

test.describe('every flag and why', () => {
  test('lists the six flags with reasons, filters and search', async ({ page }) => {
    await openToolbar(page);
    await expect(panel(page).locator('.fst-flag')).toHaveCount(6);
    await expect(panel(page).locator('.fst-reason')).toHaveText(Array(6).fill('No targeting'));
    await panel(page).getByRole('button', { name: /On this page/ }).click();
    await expect(panel(page).locator('.fst-flag')).toHaveCount(6);
    await panel(page).getByRole('button', { name: /Changed/ }).click();
    await expect(panel(page).locator('.fst-flag')).toHaveCount(0);
    await panel(page).getByRole('button', { name: /All/ }).click();
    await panel(page).getByLabel('Search flags').fill('check');
    await expect(panel(page).locator('.fst-flag code')).toHaveText(['new_checkout']);
  });

  test('explains a flag and links to it in the dashboard', async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'hero_headline').locator('.fst-flag-summary').click();
    const details = flagRow(page, 'hero_headline').locator('.fst-details');
    await expect(details).toContainText('Nothing targets this flag');
    await expect(details.locator('.fst-raw')).toHaveText('STATIC');
    const link = details.getByRole('link', { name: /Open in Flagsmith/ });
    await expect(link).toHaveAttribute('href', /\/project\/\d+\/environment\/\w+\/features\?feature=\d+$/);
  });
});

test.describe('trying the other side', () => {
  test('flips flags and values just for you, and puts them back', async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'new_checkout').getByRole('switch').click();
    await expect(page.getByRole('heading', { name: 'One-tap checkout' })).toBeVisible();
    await expect(flagRow(page, 'new_checkout')).toHaveClass(/is-changed/);
    await expect(flagRow(page, 'new_checkout').locator('.fst-reason')).toHaveText('Changed by you');
    await expect(page.locator('.fst-banner')).toContainText('1 flag changed');

    await flagRow(page, 'dark_mode').getByRole('switch').click();
    await expect(page.locator('.shop')).toHaveAttribute('data-theme', 'dark');
    await flagRow(page, 'dark_mode').getByRole('switch').click();
    await expect(page.locator('.shop')).toHaveAttribute('data-theme', 'light');
    await expect(flagRow(page, 'dark_mode')).not.toHaveClass(/is-changed/);

    await flagRow(page, 'hero_headline').locator('.fst-flag-summary').click();
    await panel(page).getByLabel('Value, just for you').fill('Chai for everyone');
    await panel(page).getByRole('button', { name: 'Apply' }).click();
    await expect(headline(page)).toHaveText('Chai for everyone');
    await panel(page).getByRole('button', { name: 'Reset to Flagsmith' }).click();
    await expect(headline(page)).toHaveText('Fresh chai, delivered in 20 minutes.');
  });

  test('keeps your changes after a reload, and only in your browser', async ({ page, browser }) => {
    await openToolbar(page);
    await flagRow(page, 'new_checkout').getByRole('switch').click();
    await page.keyboard.press('Shift+F');
    await expect(page.locator('.fst-launcher .fst-badge')).toHaveText('1');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'One-tap checkout' })).toBeVisible();

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await openShop(otherPage);
    await expect(otherPage.getByRole('heading', { name: 'One-tap checkout' })).toHaveCount(0);
    await other.close();

    await page.locator('.fst-banner').getByRole('button', { name: 'Exit preview' }).click();
    await expect(page.locator('.fst-banner')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'One-tap checkout' })).toHaveCount(0);
  });
});

test.describe('view as anyone', () => {
  test('evaluates each persona with real segments and explains why', async ({ page }) => {
    await openToolbar(page);
    await viewAs(page, 'Priya · Pro member · India');
    await expect(headline(page)).toHaveText('Welcome back, Pro member. Your next chai is on us.');
    await expect(page.locator('.delivery-banner')).toBeVisible();
    await tab(page, /Flags/).click();
    await expect(flagRow(page, 'hero_headline').locator('.fst-reason')).toHaveText('Segment: Pro members');
    await expect(flagRow(page, 'free_delivery_banner').locator('.fst-reason')).toHaveText('Segment: India customers');
    await expect(flagRow(page, 'pricing_layout').locator('.fst-reason')).toHaveText('Split test: 50% bucket');

    await viewAs(page, 'Arjun · Free plan · US');
    await expect(headline(page)).toHaveText('Fresh chai, delivered in 20 minutes.');
    await tab(page, /Flags/).click();
    await expect(flagRow(page, 'hero_headline').locator('.fst-reason')).toHaveText('No rule matched');

    await viewAs(page, 'Asha · Beta tester');
    await expect(page.getByRole('heading', { name: 'One-tap checkout' })).toBeVisible();
    await tab(page, /Flags/).click();
    await expect(flagRow(page, 'new_checkout').locator('.fst-reason')).toHaveText('Set for this user');

    await tab(page, 'View as').click();
    await panel(page).getByRole('button', { name: 'Back to my view' }).click();
    await expect(page.locator('.fst-banner')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'One-tap checkout' })).toHaveCount(0);
  });

  test('views as any traits typed by hand', async ({ page }) => {
    await openToolbar(page);
    await tab(page, 'View as').click();
    await panel(page).getByLabel('Traits, one per line as key=value').fill('country=IN\nplan=pro');
    await panel(page).getByRole('button', { name: 'View as this user' }).click();
    await expect(headline(page)).toHaveText('Welcome back, Pro member. Your next chai is on us.');
    await expect(page.locator('.fst-banner')).toContainText('Custom user (country=IN, plan=pro)');
  });
});

test.describe('compare two users', () => {
  test('shows the flags that differ and why, without touching the page', async ({ page }) => {
    await openToolbar(page);
    await tab(page, 'Compare').click();
    await expect(panel(page).locator('.fst-compare-summary')).toHaveText('3 of 6 flags differ between This page and Priya.');
    await expect(panel(page).locator('.fst-compare-key code')).toHaveText(['free_delivery_banner', 'hero_headline', 'pricing_layout']);
    const hero = panel(page).locator('.fst-compare-row', { hasText: 'hero_headline' });
    await expect(hero.locator('.fst-reason')).toHaveText(['No targeting', 'Segment: Pro members']);
    await expect(headline(page)).toHaveText('Fresh chai, delivered in 20 minutes.');
    await expect(page.locator('.fst-banner')).toHaveCount(0);
  });

  test('changes, swaps and matches users', async ({ page }) => {
    await openToolbar(page);
    await tab(page, 'Compare').click();
    await panel(page).getByLabel('User A').selectOption({ label: 'Arjun · Free plan · US' });
    await panel(page).getByLabel('User B').selectOption({ label: 'Meera · Pro member · UK' });
    await expect(panel(page).locator('.fst-compare-summary')).toContainText('differ between Arjun and Meera');
    await expect(panel(page).locator('.fst-compare-key code').first()).toHaveText('hero_headline');
    await panel(page).getByRole('button', { name: 'Swap users A and B' }).click();
    await expect(panel(page).locator('.fst-compare-summary')).toContainText('between Meera and Arjun');
    await panel(page).getByLabel('User A').selectOption({ label: 'Arjun · Free plan · US' });
    await expect(panel(page).locator('.fst-compare-summary')).toHaveText('Arjun and Arjun see the same 6 flags.');
  });
});

test.describe('sharing', () => {
  test('a preview link reproduces your exact state in another browser', async ({ page, browser }) => {
    await openToolbar(page);
    await viewAs(page, 'Priya · Pro member · India');
    await tab(page, /Flags/).click();
    await flagRow(page, 'dark_mode').getByRole('switch').click();
    await tab(page, 'Share').click();
    await panel(page).getByRole('button', { name: /Copy preview link/ }).click();
    const link = await panel(page).locator('input[readonly]').inputValue();
    expect(link).toContain('#flagsmith-toolbar=');

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(link);
    await expect(headline(otherPage)).toHaveText('Welcome back, Pro member. Your next chai is on us.');
    await expect(otherPage.locator('.shop')).toHaveAttribute('data-theme', 'dark');
    await expect(otherPage.locator('.fst-banner')).toContainText(/shared preview/i);
    expect(otherPage.url()).not.toContain('flagsmith-toolbar=');
    await other.close();
  });

  test('a bug report lists every flag with its reason', async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'new_checkout').getByRole('switch').click();
    await tab(page, 'Share').click();
    await panel(page).getByRole('button', { name: /Copy bug report/ }).click();
    const report = await textOf(panel(page).locator('pre'));
    expect(report).toContain('### Flagsmith flag state');
    expect(report).toContain('| Flag | State | Value | Why | Used on this page |');
    expect(report).toMatch(/new_checkout.*Changed by you/);
  });
});

test.describe('refresh', () => {
  test('shows a change made in Flagsmith without a reload', async ({ page }) => {
    const { FlagsmithAdmin } = await import('./support');
    const admin = new FlagsmithAdmin();
    await openToolbar(page);
    const restore = await admin.setFlag('chai_of_the_day', { value: 'Masala chai' });
    try {
      await panel(page).getByRole('button', { name: 'Get the latest flags from Flagsmith' }).click();
      await expect(panel(page).locator('.fst-refresh')).toContainText('Updated');
      await expect(flagRow(page, 'chai_of_the_day')).toHaveClass(/is-fresh/);
      await expect(flagRow(page, 'chai_of_the_day')).toContainText('Changed in Flagsmith');
      await expect(page.locator('.special-name')).toHaveText('Masala chai');
      await panel(page).getByRole('button', { name: 'Get the latest flags from Flagsmith' }).click();
      await expect(panel(page).locator('.fst-refresh')).toContainText('Up to date');
    } finally {
      await restore();
    }
  });
});

test.describe('on a phone @phone', () => {
  test('the panel is a bottom sheet and the banner moves to the top @phone', async ({ page }) => {
    await openShop(page);
    await page.locator('.fst-launcher').click();
    const box = await panel(page).boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.y).toBeGreaterThan(viewport.height * 0.1);
    expect(box!.width).toBeGreaterThanOrEqual(viewport.width - 24);
    await panel(page).getByRole('button', { name: 'Got it' }).click();
    await flagRow(page, 'new_checkout').getByRole('switch').click();
    const banner = await page.locator('.fst-banner').boundingBox();
    expect(banner!.y).toBeLessThan(40);
    // All five tabs stay reachable on a narrow screen.
    await tab(page, 'Experiments').click();
    await expect(tab(page, 'Experiments')).toHaveAttribute('aria-selected', 'true');
  });
});
