import { devices, expect, test } from '@playwright/test';

test.use({
  ...devices['iPhone 13'],
  defaultBrowserType: 'chromium',
  deviceScaleFactor: 1,
  viewport: { width: 390, height: 844 },
});

test('3D asset inspector supports mobile, asset selection, camera presets and reduced motion', async ({ page }, info) => {
  await page.goto('/?room=assets&debug=1', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: '3D Asset Inspector' })).toBeVisible({ timeout: 20000 });
  await expect(page.getByTestId('asset-inspector-room')).toBeVisible();
  await expect(page.locator('canvas').first()).toBeVisible();
  await expect(page.getByTestId('game-canvas')).toHaveCount(0);

  await page.getByRole('button', { name: 'Вороги' }).click();
  const virus = page.getByRole('button', { name: /Червоний вірус/ });
  await expect(virus).toHaveAttribute('aria-pressed', 'true');
  await virus.click();
  await page.getByRole('button', { name: 'Wireframe' }).click();
  await expect(page.getByRole('button', { name: 'Wireframe' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Bounds' }).click();
  await expect(page.getByRole('button', { name: 'Bounds' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: '0° Front' }).click();
  await expect(page.getByRole('button', { name: '0° Front' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('asset-inspector-front-390x844.png') });
  await page.getByRole('button', { name: '90° Side' }).click();
  await expect(page.getByRole('button', { name: '90° Side' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('asset-inspector-side-390x844.png') });
  await page.getByRole('button', { name: 'Top-down' }).click();
  await expect(page.getByRole('button', { name: 'Top-down' })).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: info.outputPath('asset-inspector-top-390x844.png') });
  await page.getByRole('button', { name: /Пауза/ }).click();
  await expect(page.getByRole('button', { name: /Продовжити/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: /1\.0×/ }).click();
  await expect(page.getByRole('button', { name: /0\.5×/ })).toBeVisible();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByText(/автоматичні рухи зупинено/)).toBeVisible();
  await page.screenshot({ path: info.outputPath('asset-inspector-reduced-motion.png') });

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole('heading', { name: '3D Asset Inspector' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('asset-inspector-desktop.png') });
});
