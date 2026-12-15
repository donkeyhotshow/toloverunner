import { test, expect } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('captures screenshots after world generation and measurable movement', async ({page}, info) => {
  await page.setViewportSize({width:1280,height:720});
  await openRunner(page);
  await startRun(page);
  await expect.poll(async () => (await state(page)).distance, { timeout: 30000 }).toBeGreaterThan(5);
  await info.attach('runner-at-speed', { body: await page.screenshot({animations:'disabled'}), contentType: 'image/png' });
});
