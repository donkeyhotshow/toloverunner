import { test, expect } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('run starts on center lane and clamps lateral input to three lanes', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  expect((await state(page)).lane).toBe(0);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await state(page)).lane).toBe(-1);
  for (let index = 0; index < 3; index++) await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await state(page)).lane).toBe(1);
});

test('hit removes one life; protection prevents duplicate damage in the same window', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  const result = await page.evaluate(() => {
    const debug = (window as any).__TOLOVERUNNER_STORE__;
    debug.setState({ isInvincible: false, isImmortalityActive: false, shieldActive: false });
    const before = debug.getState().lives;
    debug.getState().takeDamage();
    debug.getState().takeDamage();
    return debug.getState().lives - before;
  });
  expect(result).toBe(-1);
});

test('Shift triggers dash and S remains the slide control', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  const cooldown = () => page.evaluate(() => (window as any).__TOLOVERUNNER_STORE__.getState().dashCooldown as number);
  await page.keyboard.press('s');
  expect(await cooldown()).toBe(0);
  await page.keyboard.press('Shift');
  await expect.poll(cooldown).toBeGreaterThan(0);
});
