import { devices, expect, test } from '@playwright/test';
import { openRunner, startRun } from './support';

test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
  video: 'off',
  deviceScaleFactor: 1,
});

test('mobile HUD keeps score, route and pause in separate reserved columns', async ({ page }) => {
  for (const viewport of [
    { width: 320, height: 568 },
    { width: 320, height: 650 },
    { width: 375, height: 667 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
  ]) {
    await page.setViewportSize(viewport);
    if (page.url() === 'about:blank') {
      await openRunner(page);
      await startRun(page);
    }

    const geometry = await page.evaluate(() => {
      const rect = (selector: string) => {
        const element = document.querySelector(selector);
        if (!(element instanceof HTMLElement)) throw new Error(`Missing HUD element: ${selector}`);
        const box = element.getBoundingClientRect();
        return { x: box.x, y: box.y, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
      };
      const score = rect('[data-testid="score-panel"]');
      const course = rect('.strip-course');
      const pause = rect('[data-testid="pause-button"]');
      const hud = rect('.strip-hud');
      const courseScrollWidth = document.querySelector('.strip-course')?.scrollWidth ?? 0;
      const courseClientWidth = document.querySelector('.strip-course')?.clientWidth ?? 0;
      const scoreScrollWidth = document.querySelector('[data-testid="score-panel"]')?.scrollWidth ?? 0;
      const scoreClientWidth = document.querySelector('[data-testid="score-panel"]')?.clientWidth ?? 0;
      return { score, course, pause, hud, courseScrollWidth, courseClientWidth, scoreScrollWidth, scoreClientWidth };
    });

    expect(geometry.score.x + geometry.score.width).toBeLessThanOrEqual(geometry.course.x + 1);
    expect(geometry.course.right).toBeLessThanOrEqual(geometry.pause.x + 1);
    expect(geometry.pause.right).toBeLessThanOrEqual(viewport.width);
    expect(geometry.score.y).toBeCloseTo(geometry.course.y, 0);
    expect(geometry.pause.height).toBeGreaterThanOrEqual(44);
    expect(geometry.hud.right).toBeLessThanOrEqual(viewport.width);
    expect(geometry.courseScrollWidth).toBeLessThanOrEqual(geometry.courseClientWidth + 1);
    expect(geometry.scoreScrollWidth).toBeLessThanOrEqual(geometry.scoreClientWidth + 1);
  }
});
