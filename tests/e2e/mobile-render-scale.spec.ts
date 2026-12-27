import { expect, test } from '@playwright/test';
import { openRunner } from './support';

test.describe('mobile render scale follows the quality profile', () => {
  test('manual HIGH quality renders a 3x phone display above 1x, LOW stays at 1x', async ({ browser }) => {
    test.setTimeout(120000);
    for (const [quality, expected] of [[2, 1.25], [0, 1]] as const) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
      await ctx.addInitScript(([q]) => {
        window.localStorage.setItem('toloverunner_v2_quality', JSON.stringify({ mode: 'manual', quality: q }));
      }, [quality]);
      const page = await ctx.newPage();
      await openRunner(page);
      await expect.poll(async () => page.evaluate(() => {
        const canvas = document.querySelector('canvas') as HTMLCanvasElement;
        return Math.round((canvas.width / canvas.clientWidth) * 100) / 100;
      }), { timeout: 20000 }).toBe(expected);
      await ctx.close();
    }
  });
});
