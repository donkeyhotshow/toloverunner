import { test, expect } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('solo release menu opens the real shop, rejects unaffordable purchases and returns to gameplay', async ({ page }) => {
  await openRunner(page);
  await page.getByTestId('shop-button').click();
  await expect(page.getByTestId('shop-screen')).toBeVisible();
  await expect(page.getByTestId('buy-MAX_LIFE')).toBeDisabled();
  await page.getByTestId('shop-back').click();
  await startRun(page);
  expect((await state(page)).status).toBe('PLAYING');
});

test('a purchased life and spent genes survive a reload', async ({ page }) => {
  await openRunner(page);
  await page.evaluate(() => {
    const debug = (window as any).__TOLOVERUNNER_STORE__;
    debug.setState({ genesCollected: 10, maxLives: 3 });
  });
  await page.getByTestId('shop-button').click();
  await page.getByTestId('buy-MAX_LIFE').click();
  await expect(page.getByTestId('shop-balance')).toHaveText('2 генів');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByTestId('shop-button').click();
  await expect(page.getByTestId('shop-balance')).toHaveText('2 генів');
  await page.getByTestId('shop-back').click();
  await startRun(page);
  expect((await state(page)).maxLives).toBe(4);
});
