import { expect, test } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('run distance advances and the classic HUD stays synchronized with the authoritative distance', async ({ page }) => {
  await openRunner(page);
  await startRun(page);

  await expect.poll(async () => (await state(page)).distance, {
    timeout: 10_000,
    intervals: [100, 250, 500],
    message: 'the authoritative run distance should advance during active gameplay',
  }).toBeGreaterThan(0);

  // Read the store and rendered HUD in one browser task. Separate reads race
  // the animation frame and can compare two different distance values.
  await expect.poll(async () => page.evaluate(() => {
    const current = (window as any).__TOLOVERUNNER_STORE__.getState();
    const distance = Math.max(0, Math.floor(current.distance));
    const expected = current.gameMode === 'ENDLESS'
      ? distance
      : Math.max(0, 3000 - distance);
    const rendered = document.querySelector('[data-testid="distance"]')?.textContent;
    return rendered === `${expected.toLocaleString('uk-UA')} м`;
  }), {
    timeout: 10_000,
    intervals: [100, 250, 500],
    message: 'the HUD distance should match the authoritative game state',
  }).toBe(true);
});
