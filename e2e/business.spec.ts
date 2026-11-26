import { expect, test } from '@playwright/test';
import { FlagsmithAdmin, flagRow, openToolbar, panel, signIn, tab, viewAs, watchEvents } from './support';

// Acceptance tests: each one checks a promise the README makes, against the real self-hosted Flagsmith.

const admin = new FlagsmithAdmin();

test('a signed-in customer joins the experiment, and the exposure reaches Flagsmith', async ({ page }) => {
  const events = watchEvents(page);
  await openToolbar(page);
  await tab(page, 'Experiments').click();
  await expect(panel(page)).toContainText('Flagsmith only puts identified users into experiments');

  await signIn(page);
  const card = panel(page).locator('.fst-exp', { hasText: 'Annual plan first' });
  await expect(card).toContainText('in the experiment');
  await expect(card).toContainText('Exposure recorded at');

  await page.locator('#plans').getByRole('button', { name: 'Subscribe' }).first().click();
  await expect(panel(page).locator('.fst-event', { hasText: 'subscribe_clicked' })).toContainText('kabir');

  await events.flush();
  await expect.poll(() => events.all().map((e) => `${e.event}:${e.identifier}`)).toEqual(
    expect.arrayContaining(['$flag_exposure:kabir', 'subscribe_clicked:kabir']),
  );
});

test('while previewing, no event for the previewed user ever leaves the browser', async ({ page }) => {
  const events = watchEvents(page);
  await openToolbar(page);
  await signIn(page);
  await events.flush();
  await viewAs(page, 'Priya · Pro member · India');
  await tab(page, 'Experiments').click();
  await expect(panel(page).locator('.fst-callout')).toContainText("You're previewing");
  await expect(panel(page).locator('.fst-exp')).toContainText('Exposure held back');

  await page.locator('#plans').getByRole('button', { name: 'Subscribe' }).first().click();
  await expect(panel(page).locator('.fst-event.is-unsent').first()).toContainText('held back: preview');

  await events.flush();
  await page.waitForTimeout(500);
  const leaked = events.all().filter((e) => (e.identifier ?? '').startsWith('toolbar-preview-') || e.event === 'subscribe_clicked');
  expect(leaked).toEqual([]);
});

test('a changed flag also holds events back, even for the real user', async ({ page }) => {
  const events = watchEvents(page);
  await openToolbar(page);
  await signIn(page);
  await events.flush();
  const before = events.all().length;
  await flagRow(page, 'pricing_layout').getByRole('switch').click();
  await page.locator('#plans').getByRole('button', { name: 'Subscribe' }).first().click();
  await events.flush();
  await page.waitForTimeout(500);
  expect(events.all().slice(before).filter((e) => e.event === 'subscribe_clicked')).toEqual([]);
});

test('View as and Compare never save a user in Flagsmith', async ({ page }) => {
  await openToolbar(page);
  await viewAs(page, 'Priya · Pro member · India');
  await viewAs(page, 'Meera · Pro member · UK');
  await tab(page, 'Compare').click();
  await panel(page).getByLabel('User A').selectOption({ label: 'Arjun · Free plan · US' });
  await expect(panel(page).locator('.fst-compare-summary')).toBeVisible();
  expect(await admin.identities('toolbar-preview')).toEqual([]);
});

test('the setup check catches a flag nobody created, and clears once it exists', async ({ page }) => {
  await admin.deleteFlag('winter_menu');
  await openToolbar(page);
  const chip = panel(page).locator('.fst-setup-chip');
  await expect(chip).toHaveText('1 to fix');
  await chip.click();
  await expect(panel(page).locator('.fst-issue--problem')).toContainText('This page reads "winter_menu", which isn\'t in Flagsmith');
  await expect(page.locator('#winter')).toHaveCount(0);

  await admin.createFlag('winter_menu', true);
  try {
    await panel(page).getByRole('button', { name: 'Get the latest flags from Flagsmith' }).click();
    await expect(page.locator('#winter')).toBeVisible();
    await expect(chip).toHaveText('Setup OK');
    await expect(panel(page).locator('.fst-setup-ok')).toBeVisible();
  } finally {
    await admin.deleteFlag('winter_menu');
  }
});
