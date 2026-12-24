import { expect, test } from '@playwright/test';
import { openRunner } from './support';

test('graphics quality can be selected manually or returned to automatic mode', async ({ page }) => {
  await openRunner(page);
  const selector = page.getByTestId('graphics-quality-select');

  await expect(selector).toHaveValue('auto');
  await selector.selectOption('3');
  await expect(selector).toHaveValue('3');

  await selector.selectOption('auto');
  await expect(selector).toHaveValue('auto');
});
