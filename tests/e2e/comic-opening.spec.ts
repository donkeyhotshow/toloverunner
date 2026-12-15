import { devices, expect, test } from '@playwright/test';
import { openRunner, startRun } from './support';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1, viewport: { width: 320, height: 640 } });

test('cover fits a narrow display and the first lesson appears at the track cue', async ({ page }) => {
  await openRunner(page);
  const cover = page.getByTestId('comic-cover');
  await expect(cover.getByRole('heading', { name: 'ToLOVERunner' })).toBeVisible();
  await expect(cover.getByText('WASD', { exact: false })).toHaveCount(0);
  await expect(cover.getByTestId('start-button')).toBeInViewport();
  await startRun(page);
  const hint = page.getByTestId('course-hint');
  await expect(hint).toHaveAttribute('data-lesson', 'jump', { timeout: 40000 });
  await expect(hint.getByText('Кнопка ↑ або свайп угору')).toBeVisible();
  await expect(page.getByTestId('touch-jump')).toBeVisible();
});

test('hiding the HUD leaves the mobile movement and dash buttons usable', async ({ page }) => {
  await openRunner(page);
  await page.getByRole('button', { name: 'Без панелі' }).tap();
  await startRun(page);
  await expect(page.getByTestId('hud')).toBeHidden();
  await expect(page.getByTestId('touch-jump')).toBeVisible();
  await expect(page.getByTestId('dash-button')).toBeVisible();
});
