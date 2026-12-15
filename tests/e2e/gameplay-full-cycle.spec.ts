import { test, expect } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('pause freezes progress; resuming keeps the same course and position', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(3);
  await page.keyboard.press('ArrowRight');
  await page.getByTestId('pause-button').click();
  await expect(page.getByTestId('pause-screen')).toBeVisible();
  const paused = await state(page);
  await page.waitForTimeout(300);
  expect(await state(page)).toEqual(paused);
  await page.getByTestId('resume-button').click();
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(paused.distance);
  expect((await state(page)).seed).toBe(paused.seed);
  expect((await state(page)).lane).toBe(paused.lane);
});

test('loss displays the result and retry starts a new run', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  const seed = (await state(page)).seed;
  await page.evaluate(() => {
    const debug = (window as any).__TOLOVERUNNER_STORE__;
    debug.setState({ lives: 1, isInvincible: false, isImmortalityActive: false, shieldActive: false });
    debug.getState().takeDamage();
  });
  await expect(page.getByTestId('game-over')).toBeVisible({timeout: 20000});
  await page.getByTestId('retry-button').click();
  await expect(page.getByTestId('hud')).toHaveAttribute('data-status','PLAYING', {timeout: 45000});
  expect((await state(page)).seed).not.toBe(seed);
  expect((await state(page)).lives).toBe((await state(page)).maxLives);
});
