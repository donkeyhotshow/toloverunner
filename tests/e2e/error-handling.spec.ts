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

test('exports a useful startup crash report even if the 3D recorder never mounts', async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, options?: unknown) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return Reflect.apply(getContext, this, [type, options]);
    } as typeof getContext;
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Не вдалося запустити 3D-графіку' })).toBeVisible({ timeout: 30_000 });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Зберегти звіт', exact: true }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const parts: Buffer[] = [];
  for await (const part of stream!) parts.push(Buffer.from(part));
  const report = JSON.parse(Buffer.concat(parts).toString());
  expect(report.errors).toEqual(expect.arrayContaining([
    expect.objectContaining({ message: expect.stringMatching(/Error creating WebGL context/i) }),
  ]));
  expect(report.screenshots).toEqual([]);
});
