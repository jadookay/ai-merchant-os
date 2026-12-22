const { defineConfig, devices } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests/browser',
  timeout: 30000,
  expect: { timeout: 10000 },
  fullyParallel: true,
  reporter: 'line',
  use: { headless: true },
  webServer: { command: 'node tests/browser/serve-preview.cjs', url: 'http://127.0.0.1:4173/preview-live/index.html', reuseExistingServer: !process.env.CI, timeout: 15000 },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'chrome-desktop', use: { browserName: 'chromium', channel: 'chrome' } },
    { name: 'edge-desktop', use: { browserName: 'chromium', channel: 'msedge' } },
    { name: 'android-chromium-pixel', use: { ...devices['Pixel 7'] } },
    { name: 'webkit-desktop-safari-engine', use: { browserName: 'webkit' } },
    { name: 'ios-webkit-iphone', use: { ...devices['iPhone 13'] } },
    { name: 'firefox-desktop', use: { browserName: 'firefox' } },
  ],
});
