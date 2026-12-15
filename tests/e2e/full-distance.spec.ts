import { expect, test } from '@playwright/test';
import type { StoreApi } from 'zustand';
import type { GameState } from '../../store/storeTypes';
import { openRunner, startRun, state } from './support';

type QAWindow = Window & { __TOLOVERUNNER_STORE__: StoreApi<GameState> };

test.use({ viewport: { width: 500, height: 430 } });

test('the reserved ground route can reach the real 3 km finish', async ({ page }) => {
  test.skip(process.env.E2E_FULL_DISTANCE !== '1', 'Opt-in long browser run; requires the QA build.');
  test.setTimeout(20 * 60 * 1000);
  await openRunner(page);
  await startRun(page);
  // This pilot reads telemetry and steers via the keyboard input handler.
  // It never changes the speed, goal, lives, position or obstacle state.
  await page.evaluate(() => {
    const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
    const offset = (store.getState().procGen as unknown as { routeOffset: number }).routeOffset;
    const route = [0, -1, 0, 1];
    const timer = window.setInterval(() => {
      const { status, distance, localPlayerState } = store.getState();
      if (status !== 'PLAYING') {
        window.clearInterval(timer);
        return;
      }
      // Switch 6m into the 32m overlap to allow for the HUD distance update delay.
      const next = route[(offset + Math.floor(Math.max(0, distance - 6) / 120)) % route.length];
      if (next === undefined || next === localPlayerState.lane) return;
      const code = next > localPlayerState.lane ? 'ArrowRight' : 'ArrowLeft';
      window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true, cancelable: true }));
      window.dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true }));
    }, 50);
  });
  await expect.poll(async () => (await state(page)).status, { timeout: 18 * 60 * 1000, intervals: [1000] }).not.toBe('PLAYING');
  await expect(page.getByTestId('victory-screen')).toBeVisible();
  const finish = await state(page);
  expect(finish.distance).toBeGreaterThanOrEqual(3000);
  expect(finish.lives).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('toloverunner_v2') ?? '{}').stats?.wins)).toBe(1);
});
