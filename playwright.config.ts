import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests: the Pulseboard demo in real browsers, against the self-hosted
 * Flagsmith from docker/. Start it and seed it first (pnpm flagsmith:up && pnpm seed).
 *
 *   pnpm e2e                          # Chrome, Firefox, WebKit and a phone
 *   pnpm e2e --project=chromium       # one browser
 *
 * The tests share one Flagsmith environment, so they run one at a time, and any
 * test that changes Flagsmith puts it back afterwards.
 */
const desktop = { viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL: process.env.DEMO_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Uses the Chrome installed on the machine when PW_CHROME_CHANNEL=chrome, otherwise Playwright's Chromium.
    { name: 'chromium', use: { ...devices['Desktop Chrome'], ...desktop, channel: process.env.PW_CHROME_CHANNEL }, grepInvert: /@phone/ },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], ...desktop }, grepInvert: /@phone/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'], ...desktop }, grepInvert: /@phone/ },
    { name: 'android', use: { ...devices['Pixel 7'], channel: process.env.PW_CHROME_CHANNEL }, grep: /@phone/ },
    { name: 'iphone', use: { ...devices['iPhone 15'] }, grep: /@phone/ },
  ],
  webServer: {
    command: 'pnpm dev',
    url: process.env.DEMO_URL ?? 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
