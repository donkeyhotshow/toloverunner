import {test, expect} from '@playwright/test';
import {openRunner} from './support';

test('production PWA manifest is served as JSON rather than an HTML fallback', async ({page, request}) => {
  test.skip(!(process.env.CI || process.env.E2E_USE_DIST), 'Production output is required for this PWA test.');
  await openRunner(page);
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  expect(await response.json()).toMatchObject({ name: 'ToLOVERunner', display: 'fullscreen' });
  const worker = await request.get('/sw.js');
  expect(worker.ok()).toBe(true);
  expect(await worker.text()).toContain('precacheAndRoute');
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())), {timeout:20000}).toBe(true);
});
