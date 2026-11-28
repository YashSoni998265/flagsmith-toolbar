import { expect, test } from '@playwright/test';
import { ASHA, FlagsmithAdmin, KABIR, MEERA, PRIYA, demoEnv, filter, flagRow, go, openApp, openToolbar, pageTitle, panel, tab, textOf, viewAs } from './support';

// Functional tests: one per step of TESTING.md, on Pulseboard.

test.describe('opening the toolbar', () => {
  test('opens from the launcher, shows the instance and makes room for itself', async ({ page }) => {
    await openApp(page);
    await expect(pageTitle(page)).toHaveText('Overview');
    await expect(page.locator('.flag-tag', { hasText: 'kpi_cards' })).toBeHidden();
    await page.locator('.fst-launcher').click();
    await expect(panel(page)).toBeVisible();
    await expect(panel(page).locator('.fst-connection')).toContainText(`Self-hosted Flagsmith · ${new URL(demoEnv().api).host}`);
    await expect(panel(page).getByRole('tab')).toHaveText(['Flags (29)', 'View as', 'Compare', 'Share', 'Experiments']);
    expect(await page.evaluate(() => document.documentElement.style.paddingRight)).toBe('424px');
    // While the toolbar is open, the app names the flag behind each part of the page.
    await expect(page.locator('.flag-tag', { hasText: 'kpi_cards' })).toBeVisible();
    await expect(panel(page).locator('.fst-welcome')).toBeVisible();
    await panel(page).getByRole('button', { name: 'Got it' }).click();
    await expect(panel(page).locator('.fst-welcome')).toHaveCount(0);
  });

  test('opens and closes with Shift+F and Esc, but not while typing', async ({ page }) => {
    await openApp(page);
    await page.keyboard.press('Shift+F');
    await expect(panel(page)).toBeVisible();
    await panel(page).getByRole('tab', { name: 'View as' }).click();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);
    await page.locator('.search').click();
    await page.keyboard.press('Shift+F');
    await expect(panel(page)).toHaveCount(0);
    await expect(page.getByRole('textbox', { name: 'Jump to a page' })).toHaveValue('F');
  });
});

test.describe("Pulseboard's layout", () => {
  test('the sidebar fits without scrolling, and folds and unfolds', async ({ page }) => {
    await openApp(page);
    const sidebar = page.locator('.sidebar');
    expect(await sidebar.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
    const viewport = page.viewportSize()!;
    expect((await page.getByRole('button', { name: 'Collapse the sidebar' }).boundingBox())!.y).toBeLessThan(viewport.height);
    await expect(page.getByText('Chat with support')).toBeInViewport();
    await page.getByRole('button', { name: 'Collapse the sidebar' }).click();
    await expect.poll(async () => (await sidebar.boundingBox())!.width).toBeLessThan(100);
    await page.reload();
    await expect.poll(async () => (await sidebar.boundingBox())!.width).toBeLessThan(100);
    await page.getByRole('button', { name: 'Expand the sidebar' }).click();
    await expect.poll(async () => (await sidebar.boundingBox())!.width).toBeGreaterThan(200);
  });
});

test.describe('every flag and why', () => {
  test('lists all 29 flags, grouped by the page, with filters and search', async ({ page }) => {
    await openToolbar(page);
    await expect(panel(page).locator('.fst-flag')).toHaveCount(29);
    await expect(panel(page).locator('.fst-group-title')).toHaveText([/On this page\s*10/, /Other flags\s*19/]);
    await filter(page, 'On this page').click();
    await expect(panel(page).locator('.fst-flag')).toHaveCount(10);
    await filter(page, 'Changed').click();
    await expect(panel(page).locator('.fst-flag')).toHaveCount(0);
    await filter(page, 'All').click();
    await panel(page).getByLabel('Search flags').fill('csv');
    await expect(panel(page).locator('.fst-flag code')).toHaveText(['csv_export']);
  });

  test('follows the app from page to page', async ({ page }) => {
    await openToolbar(page);
    // Only Pulseboard's main area scrolls, and each page starts at its top.
    await page.mouse.move(700, 500);
    await page.mouse.wheel(0, 800);
    await expect.poll(() => page.evaluate(() => document.querySelector('.main')!.scrollTop)).toBeGreaterThan(0);
    await go(page, 'Settings');
    await expect.poll(() => page.evaluate(() => document.querySelector('.main')!.scrollTop)).toBe(0);
    await filter(page, 'On this page').click();
    await expect(panel(page).locator('.fst-flag code')).toHaveText([
      'announcement_bar',
      'api_rate_limit',
      'command_palette',
      'dark_mode',
      'eu_data_residency',
      'slack_integration',
      'support_chat',
      'webhooks_v2',
    ]);
    await filter(page, 'All').click();
    await flagRow(page, 'kpi_cards').locator('.fst-flag-summary').click();
    await expect(flagRow(page, 'kpi_cards').locator('.fst-details')).toContainText('Read on: /');
    await flagRow(page, 'mobile_offline_sync').locator('.fst-flag-summary').click();
    await expect(flagRow(page, 'mobile_offline_sync').locator('.fst-details')).toContainText('Not read on any page yet');
  });

  test('explains a flag and links to it in the dashboard', async ({ page }) => {
    await openToolbar(page);
    await expect(flagRow(page, 'onboarding_checklist').locator('.fst-reason')).toHaveText('Segment: New workspaces');
    await expect(flagRow(page, 'data_retention_days').locator('.fst-reason')).toHaveText('No rule matched');
    await expect(flagRow(page, 'kpi_cards').locator('.fst-type')).toHaveText('JSON');
    await expect(flagRow(page, 'data_retention_days').locator('.fst-type')).toHaveText('Number');
    await flagRow(page, 'chart_style').locator('.fst-flag-summary').click();
    const details = flagRow(page, 'chart_style').locator('.fst-details');
    await expect(details).toContainText('Nothing targets this flag');
    await expect(details.locator('.fst-raw')).toHaveText('STATIC');
    const link = details.getByRole('link', { name: /Open in Flagsmith/ });
    await expect(link).toHaveAttribute('href', /\/project\/\d+\/environment\/\w+\/features\?feature=\d+$/);
  });
});

test.describe('trying the other side', () => {
  test('flips flags and values just for you, and puts them back', async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'ai_insights').getByRole('switch').click();
    await expect(page.locator('.ai-card')).toBeVisible();
    await expect(flagRow(page, 'ai_insights')).toHaveClass(/is-changed/);
    await expect(flagRow(page, 'ai_insights').locator('.fst-reason')).toHaveText('Changed by you');
    await expect(page.locator('.fst-banner')).toContainText('1 flag changed');

    await flagRow(page, 'dark_mode').getByRole('switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await flagRow(page, 'dark_mode').getByRole('switch').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(flagRow(page, 'dark_mode')).not.toHaveClass(/is-changed/);

    // A text value: the main chart's style.
    await flagRow(page, 'chart_style').locator('.fst-flag-summary').click();
    await panel(page).getByLabel('Value, just for you').fill('bar');
    await panel(page).getByRole('button', { name: 'Apply' }).click();
    await expect(page.locator('.chart-bar').first()).toBeVisible();
    await panel(page).getByRole('button', { name: 'Reset to Flagsmith' }).click();
    await expect(page.locator('.chart-bar')).toHaveCount(0);

    // A JSON value: which cards the overview shows.
    await flagRow(page, 'kpi_cards').locator('.fst-flag-summary').click();
    await panel(page).getByLabel('Value, just for you').fill('["sessions","avg_session"]');
    await panel(page).getByRole('button', { name: 'Apply' }).click();
    await expect(page.locator('.kpi-label')).toHaveText(['Sessions', 'Avg. session']);
  });

  test('keeps your changes after a reload, and only in your browser', async ({ page, browser }) => {
    await openToolbar(page);
    await flagRow(page, 'ai_insights').getByRole('switch').click();
    await page.keyboard.press('Shift+F');
    await expect(page.locator('.fst-launcher .fst-badge')).toHaveText('1');
    await page.reload();
    await expect(page.locator('.ai-card')).toBeVisible();

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await openApp(otherPage);
    await expect(otherPage.locator('.ai-card')).toHaveCount(0);
    await other.close();

    await page.locator('.fst-banner').getByRole('button', { name: 'Exit preview' }).click();
    await expect(page.locator('.fst-banner')).toHaveCount(0);
    await expect(page.locator('.ai-card')).toHaveCount(0);
  });
});

test.describe('view as anyone', () => {
  test('shows each customer exactly as Flagsmith sees them, and why', async ({ page }) => {
    await openToolbar(page);
    await viewAs(page, PRIYA);
    await expect(page.locator('.ai-card')).toHaveCount(0);
    await tab(page, /Flags/).click();
    await expect(flagRow(page, 'ai_insights').locator('.fst-reason')).toHaveText('No rule matched');
    await expect(flagRow(page, 'data_retention_days').locator('.fst-reason')).toHaveText('Segment: Pro plan');

    await viewAs(page, KABIR);
    await expect(page.locator('.ai-card')).toBeVisible();
    await tab(page, /Flags/).click();
    await expect(flagRow(page, 'ai_insights').locator('.fst-reason')).toHaveText('Segment: AI Insights rollout');

    await viewAs(page, ASHA);
    await go(page, 'Reports');
    await expect(page.locator('.builder--new')).toBeVisible();
    // Pro can export, and the export is a real file.
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export CSV' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('signup-funnel.csv');
    const { readFileSync } = await import('node:fs');
    expect(readFileSync((await file.path())!, 'utf8')).toContain('Visited the site,48210,100%,100.0%');
    await tab(page, /Flags/).click();
    await expect(flagRow(page, 'report_builder_v2').locator('.fst-reason')).toHaveText('Set for this user');

    await viewAs(page, MEERA);
    await go(page, 'Team');
    await expect(page.getByText('SAML 2.0 with Okta')).toBeVisible();
    // The audit log's avatars stay round.
    expect((await page.locator('.audit .avatar').first().boundingBox())!.width).toBeLessThan(30);

    await tab(page, 'View as').click();
    await panel(page).getByRole('button', { name: 'Back to my view' }).click();
    await expect(page.locator('.fst-banner')).toHaveCount(0);
    await expect(page.getByText('SAML 2.0 with Okta')).toHaveCount(0);
  });

  test('views as any traits typed by hand', async ({ page }) => {
    await openToolbar(page);
    await tab(page, 'View as').click();
    await panel(page).getByLabel('Traits, one per line as key=value').fill('plan=enterprise\ncountry=DE');
    await panel(page).getByRole('button', { name: 'View as this user' }).click();
    await expect(page.locator('.fst-banner')).toContainText('Custom user (plan=enterprise, country=DE)');
    await go(page, 'Settings');
    await expect(page.locator('.region').nth(1)).not.toHaveClass(/is-disabled/);
  });
});

test.describe('compare two users', () => {
  test('answers the support ticket: why Kabir has AI Insights and Priya does not', async ({ page }) => {
    await openToolbar(page);
    await tab(page, 'Compare').click();
    await panel(page).getByLabel('User A').selectOption({ label: PRIYA });
    await panel(page).getByLabel('User B').selectOption({ label: KABIR });
    await expect(panel(page).locator('.fst-compare-summary')).toContainText('of 29 flags differ between Priya Sharma and Kabir Mehta');
    const ai = panel(page).locator('.fst-compare-row', { hasText: 'ai_insights' });
    await expect(ai.locator('.fst-reason')).toHaveText(['No rule matched', 'Segment: AI Insights rollout']);
    // Comparing never touches the page.
    await expect(page.locator('.fst-banner')).toHaveCount(0);
    await expect(page.locator('.ai-card')).toHaveCount(0);
  });

  test('changes, swaps and matches users', async ({ page }) => {
    await openToolbar(page);
    await tab(page, 'Compare').click();
    await expect(panel(page).locator('.fst-compare-summary')).toContainText('flags differ between This page and Priya Sharma');
    const retention = panel(page).locator('.fst-compare-row', { hasText: 'data_retention_days' });
    await expect(retention.locator('.fst-reason')).toHaveText(['No rule matched', 'Segment: Pro plan']);
    await panel(page).getByRole('button', { name: 'Swap users A and B' }).click();
    await expect(panel(page).locator('.fst-compare-summary')).toContainText('between Priya Sharma and This page');
    await panel(page).getByLabel('User B').selectOption({ label: PRIYA });
    await expect(panel(page).locator('.fst-compare-summary')).toHaveText('Priya Sharma and Priya Sharma see the same 29 flags.');
  });
});

test.describe('sharing', () => {
  test('a preview link reproduces your exact state in another browser', async ({ page, browser }) => {
    await openToolbar(page);
    await viewAs(page, KABIR);
    await tab(page, /Flags/).click();
    await flagRow(page, 'dark_mode').getByRole('switch').click();
    await tab(page, 'Share').click();
    await panel(page).getByRole('button', { name: /Copy preview link/ }).click();
    const link = await panel(page).locator('input[readonly]').inputValue();
    expect(link).toContain('#flagsmith-toolbar=');

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(link);
    await expect(otherPage.locator('.ai-card')).toBeVisible();
    await expect(otherPage.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(otherPage.locator('.fst-banner')).toContainText(/shared preview/i);
    expect(otherPage.url()).not.toContain('flagsmith-toolbar=');
    await other.close();
  });

  test('a bug report lists every flag with its reason', async ({ page }) => {
    await openToolbar(page);
    await flagRow(page, 'ai_insights').getByRole('switch').click();
    await tab(page, 'Share').click();
    await panel(page).getByRole('button', { name: /Copy bug report/ }).click();
    const report = await textOf(panel(page).locator('pre'));
    expect(report).toContain('### Flagsmith flag state');
    expect(report).toContain('| Flag | State | Value | Why | Used on this page |');
    expect(report).toMatch(/ai_insights.*Changed by you/);
  });
});

test.describe('refresh', () => {
  test('shows a change made in Flagsmith without a reload', async ({ page }) => {
    const admin = new FlagsmithAdmin();
    await openToolbar(page);
    const restore = await admin.setFlag('announcement_bar', { value: 'Scheduled maintenance on Sunday at 02:00 UTC.' });
    try {
      await panel(page).getByRole('button', { name: 'Get the latest flags from Flagsmith' }).click();
      await expect(panel(page).locator('.fst-refresh')).toContainText('Updated');
      await expect(flagRow(page, 'announcement_bar')).toHaveClass(/is-fresh/);
      await expect(flagRow(page, 'announcement_bar')).toContainText('Changed in Flagsmith');
      await expect(page.locator('.announcement')).toContainText('Scheduled maintenance on Sunday');
      await panel(page).getByRole('button', { name: 'Get the latest flags from Flagsmith' }).click();
      await expect(panel(page).locator('.fst-refresh')).toContainText('Up to date');
    } finally {
      await restore();
    }
  });
});

test.describe('on a phone @phone', () => {
  test('the panel is a bottom sheet and the banner moves to the top @phone', async ({ page }) => {
    await openApp(page);
    await page.locator('.fst-launcher').click();
    const box = await panel(page).boundingBox();
    const viewport = page.viewportSize()!;
    expect(box!.y).toBeGreaterThan(viewport.height * 0.1);
    expect(box!.width).toBeGreaterThanOrEqual(viewport.width - 24);
    await panel(page).getByRole('button', { name: 'Got it' }).click();
    await flagRow(page, 'ai_insights').getByRole('switch').click();
    const banner = await page.locator('.fst-banner').boundingBox();
    expect(banner!.y).toBeLessThan(40);
    // All five tabs stay reachable on a narrow screen.
    await tab(page, 'Experiments').click();
    await expect(tab(page, 'Experiments')).toHaveAttribute('aria-selected', 'true');
  });
});
