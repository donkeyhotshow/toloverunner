import { devices, expect, test } from '@playwright/test';
import type { GameState } from '../../store/storeTypes';
import { openRunner, startRun, state } from './support';
import { setupTouches } from './swipes';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1, viewport: { width: 320, height: 640 } });

test('cover fits a narrow display and gameplay has no arrows or tutorial cards', async ({ page }) => {
  await openRunner(page);
  const cover = page.getByTestId('comic-cover');
  await expect(cover.getByRole('heading', { name: 'ToLOVERunner' })).toBeVisible();
  await expect(cover.getByText('WASD', { exact: false })).toHaveCount(0);
  await expect(cover.getByTestId('start-button')).toBeInViewport();
  await startRun(page);
  await expect(page.getByTestId('course-hint')).toHaveCount(0);
  await expect(page.getByTestId('touch-controls')).toHaveCount(0);
  const dash = page.getByTestId('dash-button');
  await expect(dash).toBeVisible();
  await page.evaluate(() => {
    const store = (window as any).__TOLOVERUNNER_STORE__;
    (store as unknown as { setState: (state: Partial<GameState>) => void }).setState({ dashCooldown: 0 });
  });
  const area = (await dash.boundingBox())!;
  expect(area.x).toBeGreaterThan(245);
  expect(area.y).toBeGreaterThan(525);
  expect(640 - area.y - area.height).toBeGreaterThanOrEqual(24);
  await expect(page.getByText('До фінішу', { exact: true })).toBeVisible();
  await expect(page.getByText('Рахунок', { exact: true })).toBeVisible();
  await expect(dash).toHaveAttribute('data-ready', 'true', { timeout: 45000 });
  await dash.tap();
  await expect(dash).toHaveAttribute('data-ready', 'false');
  await expect(dash).toContainText(/\d[,.]\d с/);
  expect(await dash.locator('.strip-dash-progress i').evaluate(el => Number.parseFloat((el as HTMLElement).style.width))).toBeLessThan(100);
  await page.evaluate(() => {
    const store = (window as any).__TOLOVERUNNER_STORE__;
    (store as unknown as { setState: (state: Partial<GameState>) => void }).setState({ dashCooldown: 0 });
  });
  await expect(dash).toHaveAttribute('data-ready', 'true');
});

test('hiding the HUD leaves gestures and the dash button usable', async ({ page, context }) => {
  await openRunner(page);
  await page.getByRole('button', { name: 'Без інтерфейсу' }).tap();
  await startRun(page);
  await expect(page.getByTestId('hud')).toBeHidden();
  const t = await setupTouches(page, context);
  await t.swipe(100, 370, 190, 370);
  await expect.poll(async () => (await state(page)).lane).toBe(1);
  await expect(page.getByTestId('dash-button')).toBeVisible();
});
