import { test, expect } from '@playwright/test';
import { startRun, openRunner, gameCanvas } from './support';

for (const size of [{width:1280,height:720}, {width:390,height:844}]) {
  test.describe(`visual layout ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, hasTouch: size.width === 390, isMobile: size.width === 390 });
    test('menu and run remain inside the viewport, with screenshot evidence', async ({page}, info) => {
      await openRunner(page);
      await expect(page.getByTestId('start-button')).toBeInViewport({ ratio: 1 });
      await info.attach('menu', { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
      if (size.width === 390) {
        await page.getByTestId('start-button').tap();
        await expect(page.getByTestId('hud')).toHaveAttribute('data-status', 'PLAYING', { timeout: 45000 });
      } else {
        await startRun(page);
      }
      for (const id of ['score','health','pause-button']) {
        await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 });
      }
      await expect(gameCanvas(page)).toBeVisible();
      if (size.width === 390) {
        await expect(page.getByTestId('touch-controls')).toBeVisible();
        await page.getByTestId('touch-right').tap();
        await expect.poll(() => page.evaluate(() => (window as any).__TOLOVERUNNER_STORE__.getState().localPlayerState.lane)).toBe(1);
      }
      await info.attach('game', { body: await page.screenshot({ animations: 'disabled' }), contentType: 'image/png' });
    });
  });
}
