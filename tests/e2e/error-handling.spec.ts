import { test, expect } from '@playwright/test';
import { gameCanvas, openRunner } from './support';

test('restores the renderer after an actual WebGL context loss', async ({ page }) => {
  await openRunner(page);
  await gameCanvas(page).waitFor();
  const result = await page.evaluate(async () => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-testid=game-canvas]')!;
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    const ext = gl?.getExtension('WEBGL_lose_context');
    if (!ext) return 'unavailable';
    return new Promise<string>(resolve => {
      const timeout = setTimeout(() => resolve('timeout'), 9000);
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        setTimeout(() => ext.restoreContext(), 300);
      }, { once: true });
      canvas.addEventListener('webglcontextrestored', () => { clearTimeout(timeout); resolve('restored'); }, { once: true });
      ext.loseContext();
    });
  });
  test.skip(result === 'unavailable', 'This browser does not offer WEBGL_lose_context.');
  expect(result).toBe('restored');
  await expect(page.getByTestId('start-button')).toBeVisible();
});

test('the menu does not depend on external font servers', async ({ page }) => {
  const externalFonts: string[] = [];
  page.on('request', request => {
    if (/fonts\.(googleapis|gstatic)\.com/.test(request.url())) externalFonts.push(request.url());
  });
  await page.route('https://fonts.gstatic.com/**', route => route.abort());
  await openRunner(page);
  await expect(page.getByTestId('shop-button')).toBeEnabled();
  await expect(gameCanvas(page)).toBeVisible();
  expect(externalFonts).toEqual([]);
});
