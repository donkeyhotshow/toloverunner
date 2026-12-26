import { expect, test } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('run distance advances and the classic HUD shows the remaining course', async ({ page }) => {
  await openRunner(page);
  await startRun(page);

  await expect.poll(async () => (await state(page)).distance, {
    timeout: 10_000,
    intervals: [100, 250, 500],
    message: 'the authoritative run distance should advance during active gameplay',
  }).toBeGreaterThan(0);

  const { distance } = await state(page);
  const remaining = Math.max(0, 3000 - Math.floor(distance));
  await expect(page.getByTestId('distance')).toHaveText(
    `${remaining.toLocaleString('uk-UA')} м`,
  );
});
