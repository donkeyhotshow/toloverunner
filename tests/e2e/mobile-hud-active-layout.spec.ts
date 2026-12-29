import { expect, test } from '@playwright/test';
import { openRunner, startRun } from './support';

test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

test('active mobile HUD keeps score, finish progress and pause control in separate hit areas', async ({ page }) => {
  await openRunner(page);
  await startRun(page);

  for (const viewport of [{ width: 320, height: 568 }, { width: 320, height: 650 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await expect(page.getByTestId('hud')).toHaveAttribute('data-status', 'PLAYING');
    await expect(page.getByTestId('score')).toBeVisible();
    await expect(page.getByRole('progressbar', { name: 'Дистанція до фінішу' })).toBeVisible();
    await expect(page.getByTestId('pause-button')).toBeVisible();
    await expect(page.getByTestId('health')).toBeVisible();

    // Tutorial feedback is anchored opposite the dash control, never over the runner.
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('tolove:tutorial-hint', { detail: { action: 'jump' } })));
    const tutorial = page.getByTestId('runner-tutorial-hint');
    await expect(tutorial).toBeVisible();
    const [tutorialBox, dashBox] = await Promise.all([
      tutorial.boundingBox(),
      page.getByTestId('dash-button').boundingBox(),
    ]);
    expect(tutorialBox && dashBox).toBeTruthy();
    expect(tutorialBox!.x + tutorialBox!.width).toBeLessThan(dashBox!.x);

    const boxes = await Promise.all([
      page.getByTestId('score').boundingBox(),
      page.getByRole('progressbar', { name: 'Дистанція до фінішу' }).boundingBox(),
      page.getByTestId('pause-button').boundingBox(),
    ]);
    expect(boxes.every(Boolean), `HUD controls must have measurable boxes at ${viewport.width}px`).toBe(true);

    const [score, progress, pause] = boxes as NonNullable<(typeof boxes)[number]>[];
    const overlaps = (a: typeof score, b: typeof score) =>
      a.x < b.x + b.width && a.x + a.width > b.x &&
      a.y < b.y + b.height && a.y + a.height > b.y;

    expect(overlaps(score, progress), `score overlaps progress at ${viewport.width}px`).toBe(false);
    expect(overlaps(score, pause), `score overlaps pause at ${viewport.width}px`).toBe(false);
    expect(overlaps(progress, pause), `progress overlaps pause at ${viewport.width}px`).toBe(false);
    expect(await page.evaluate(() => window.devicePixelRatio)).toBeLessThanOrEqual(2);
  }
});
