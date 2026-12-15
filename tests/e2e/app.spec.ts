import { test, expect } from '@playwright/test';
import { openRunner, gameCanvas } from './support';

test('startup: localized menu, initialized renderer, no uncaught errors', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', err => errors.push(err.message));
  await openRunner(page);
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await expect(page.getByTestId('start-button')).toHaveText('Почати забіг');
  await expect(gameCanvas(page)).toBeVisible();
  expect(errors).toEqual([]);
});
