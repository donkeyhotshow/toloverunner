process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = '1';

import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT || 3000);
const origin = `http://127.0.0.1:${port}`;
const browserPath = process.env.E2E_CHROMIUM_PATH;
const targetDist = process.env.E2E_DIST_DIR;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 120 * 1000,
  expect: {
    timeout: 10000
  },
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : 1,
  reporter: [['list']],
  use: {
    baseURL: origin,
    launchOptions: {
      ...(browserPath ? { executablePath: browserPath } : {}),
      args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', ...(browserPath ? ['--no-zygote', '--in-process-gpu', '--use-gl=angle', '--ignore-gpu-blocklist'] : [])],
    },
    trace: 'on-first-retry',
    video: browserPath ? 'off' : 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: process.env.E2E_USE_DIST || process.env.CI ? `npx vite preview --host 127.0.0.1 --strictPort --port ${port}${targetDist ? ` --outDir ${JSON.stringify(targetDist)}` : ''}` : `npx vite --host 127.0.0.1 --strictPort --port ${port}`,
    url: origin,
    reuseExistingServer: !process.env.CI,
    timeout: (process.env.CI ? 120 : 60) * 1000,
  },
  projects: [
    {
      name: 'Desktop Chrome',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
