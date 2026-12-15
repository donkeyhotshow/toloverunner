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
  const before = (await state(page)).lives;
  await page.evaluate(() => {
    const s = (window as any).__TOLOVERUNNER_STORE__.getState();
    s.takeDamage();
    s.takeDamage();
  });
  expect((await state(page)).lives).toBe(before - 1);
});
