import { test, expect } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('countdown completes and the playable HUD becomes visible', async ({ page }) => {
  await openRunner(page);
  await page.getByTestId('start-button').click();
  await expect(page.getByTestId('countdown')).toBeVisible({ timeout: 4000 });
  await expect(page.getByTestId('hud')).toHaveAttribute('data-status','PLAYING', {timeout: 45000});
  await expect(page.getByTestId('score')).toBeVisible();
  await expect(page.getByTestId('health')).toBeVisible();
});

test('keyboard jump and slide release reach the physics state', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  await page.keyboard.down('Space');
  await expect.poll(async () => (await state(page)).height).toBeGreaterThan(0.65);
  await page.keyboard.up('Space');
  await expect.poll(async () => (await state(page)).height).toBeLessThan(0.65);
  await page.keyboard.down('ArrowDown');
  await expect.poll(async () => (await state(page)).sliding).toBe(true);
  await page.keyboard.up('ArrowDown');
  await expect.poll(async () => (await state(page)).sliding).toBe(false);
});
