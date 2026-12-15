import { test, expect } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('starts real simulation and generates track in front of the player', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  await expect.poll(() => page.evaluate(() => performance.getEntriesByName('tolove:obstacles-spawned').length)).toBeGreaterThan(0);
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(0);
});
