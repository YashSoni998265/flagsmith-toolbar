import { expect, test } from '@playwright/test';
import { ARJUN, FlagsmithAdmin, MEERA, PRIYA, SIGNED_IN, flagRow, go, openToolbar, panel, tab, viewAs, watchEvents } from './support';

// Acceptance tests: each one checks a promise the README makes, against the real self-hosted Flagsmith.

const admin = new FlagsmithAdmin();
const subscribe = (page: import('@playwright/test').Page) => page.locator('.plan--popular').getByRole('button', { name: /Subscribe/ });

test('the signed-in user joins the experiment, and the exposure reaches Flagsmith', async ({ page }) => {
  const events = watchEvents(page);
  await openToolbar(page);
  await go(page, 'Billing');
  await tab(page, 'Experiments').click();
  const card = panel(page).locator('.fst-exp', { hasText: 'Annual plan first' });
  await expect(card).toContainText('in the experiment');
  await expect(card).toContainText('Exposure recorded at');

  await subscribe(page).click();
  await expect(panel(page).locator('.fst-event', { hasText: 'subscribe_clicked' })).toContainText(SIGNED_IN);

  await events.flush();
  await expect.poll(() => events.all().map((e) => `${e.event}:${e.identifier}`)).toEqual(
    expect.arrayContaining([`$flag_exposure:${SIGNED_IN}`, `subscribe_clicked:${SIGNED_IN}`]),
  );
});

test('while previewing, no event for the previewed user ever leaves the browser', async ({ page }) => {
  const events = watchEvents(page);
  await openToolbar(page);
  await go(page, 'Billing');
  await events.flush();
  await viewAs(page, PRIYA);
  await tab(page, 'Experiments').click();
  await expect(panel(page).locator('.fst-callout')).toContainText("You're previewing");
  await expect(panel(page).locator('.fst-exp')).toContainText('Exposure held back');

  await subscribe(page).click();
  await expect(panel(page).locator('.fst-event.is-unsent').first()).toContainText('held back: preview');

  await events.flush();
  await page.waitForTimeout(500);
  const leaked = events.all().filter((e) => e.identifier === 'priya@lumenlabs.io' || e.event === 'subscribe_clicked');
  expect(leaked).toEqual([]);
});

test('a changed flag also holds events back, even for the real user', async ({ page }) => {
  const events = watchEvents(page);
  await openToolbar(page);
  await go(page, 'Billing');
  await events.flush();
  const before = events.all().length;
  await flagRow(page, 'annual_discount').getByRole('switch').click();
  await subscribe(page).click();
  await events.flush();
  await page.waitForTimeout(500);
  expect(events.all().slice(before).filter((e) => e.event === 'subscribe_clicked')).toEqual([]);
});

test('View as and Compare never save a user in Flagsmith', async ({ page }) => {
  await openToolbar(page);
  await viewAs(page, MEERA);
  await viewAs(page, ARJUN);
  await tab(page, 'Compare').click();
  await panel(page).getByLabel('User A').selectOption({ label: MEERA });
  await expect(panel(page).locator('.fst-compare-summary')).toBeVisible();
  expect(await admin.identities('toolbar-preview')).toEqual([]);
});

test('the setup check catches a flag nobody created, from any page, and clears once it exists', async ({ page }) => {
  await admin.deleteFlag('weekly_digest');
  await openToolbar(page);
  const chip = panel(page).locator('.fst-setup-chip');
  await expect(chip).toHaveText('1 to fix');
  // The mistake is on the overview. It's still reported after moving to another page.
  await go(page, 'Settings');
  await chip.click();
  await expect(panel(page).locator('.fst-issue--problem')).toContainText('This app reads "weekly_digest" (on /), which isn\'t in Flagsmith');
  await go(page, 'Overview');
  await expect(page.locator('.digest')).toHaveCount(0);

  await admin.createFlag('weekly_digest', true);
  try {
    await panel(page).getByRole('button', { name: 'Get the latest flags from Flagsmith' }).click();
    await expect(page.locator('.digest')).toBeVisible();
    await expect(chip).toHaveText('Setup OK');
  } finally {
    await admin.deleteFlag('weekly_digest');
  }
});
