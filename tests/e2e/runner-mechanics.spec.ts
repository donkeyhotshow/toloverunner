import { expect, test } from '@playwright/test';
import { openRunner, startRun, state } from './support';
import type { GameState } from '../../store/storeTypes';
import type { StoreApi } from 'zustand';

type QAWindow = Window & { __TOLOVERUNNER_STORE__: StoreApi<GameState> };

test.use({ viewport: { width: 800, height: 550 } });

test('held pause key toggles only once; returning to the tab needs explicit resume', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  const paused = page.getByTestId('pause-screen');
  await page.keyboard.down('Escape');
  await expect(paused).toBeVisible();
  await page.keyboard.down('Escape'); // Browser-generated key repeat.
  await expect(paused).toBeVisible();
  await page.keyboard.up('Escape');
  await page.keyboard.press('Escape');
  await expect(paused).toBeHidden();

  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(paused).toBeVisible();
  await page.evaluate(() => {
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  const frozen = await state(page);
  await page.waitForTimeout(350);
  expect(await state(page)).toEqual(frozen);
  await page.getByTestId('resume-button').click();
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(frozen.distance);
});

test('collects on track, hits a real obstacle, then records the revive spend immediately', async ({ page }) => {
  await openRunner(page);
  await page.evaluate(() => {
    const game = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
    const proc = game.getState().procGen as unknown as {
      requestChunk: (z: number, ...args: unknown[]) => void;
      callback: (data: Float32Array) => void;
    };
    const request = proc.requestChunk.bind(proc);
    proc.requestChunk = function (z, ...args) {
      if (z !== 0) return request(z, ...args);
      // Move the checkpoints closer for repeatability without bypassing pickup/impact logic.
      this.callback(new Float32Array([1, 0, .5, -11, 0x7bdccc, 1, 1, 10, 0, 0, -23, 0xad79e8, 3.15, 1.4]));
    };
  });
  await startRun(page);
  const progress = () => page.evaluate(() => {
    const s = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__.getState();
    return { genes: s.runGenes, gems: s.gems, lives: s.lives, distance: s.distance,
      seed: s.seed };
  });
  await expect.poll(async () => (await progress()).genes, { timeout: 45_000 }).toBe(1);
  const collected = await progress();
  expect(collected.gems).toBeGreaterThan(0);
  await page.evaluate(() => {
    const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
    // Set the last life, not collision or progress. The generated obstacle
    // must still hit the player through the actual physics path.
    store.setState({ lives: 1, isInvincible: false, isImmortalityActive: false, shieldActive: false });
  });
  await expect.poll(async () => (await progress()).lives, { timeout: 30_000 }).toBe(0);
  const hit = await state(page);
  await expect(page.getByTestId('game-over')).toBeVisible({ timeout: 20_000 });
  const result = await state(page);
  expect(result.distance).toBe(hit.distance);
  expect(result.score).toBe(hit.score);
  expect(result.distance).toBeGreaterThan(20);
  expect(result.distance).toBeLessThan(25);

  await page.getByTestId('revive-button').click();
  await expect(page.getByTestId('hud')).toHaveAttribute('data-status', 'PLAYING');
  expect((await progress()).seed).toBe(collected.seed);
  expect((await progress()).gems).toBe(collected.gems - 1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('toloverunner_v2') ?? '{}').gems)).toBe(collected.gems - 1);
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(result.distance);
});
