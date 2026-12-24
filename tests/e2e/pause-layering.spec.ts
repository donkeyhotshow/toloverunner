import { expect, test } from '@playwright/test';
import { openRunner, startRun } from './support';

test('pause panel stays above the game canvas', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openRunner(page);
  await startRun(page);
  await page.waitForTimeout(1200);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('pause-screen')).toBeVisible();
  const covered = await page.evaluate(() => {
    const panel = document.querySelector('[data-testid=pause-screen]')!;
    const box = panel.getBoundingClientRect();
    const foreign = new Set<string>();
    for (let x = box.left + 4; x < box.right; x += 16) {
      for (let y = box.top + 4; y < box.bottom; y += 12) {
        const el = document.elementFromPoint(x, y);
        if (el && !panel.contains(el)) foreign.add(el.tagName);
      }
    }
    const canvas = document.querySelector('[data-testid=game-viewport]') as HTMLElement;
    return { foreign: [...foreign], isolated: getComputedStyle(canvas).isolation };
  });
  expect(covered.foreign).toEqual([]);
  expect(covered.isolated).toBe('isolate');
});
