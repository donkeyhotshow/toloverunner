import { expect, test } from '@playwright/test';
import { gameCanvas, openRunner, startRun } from './support';

const entryModule = /\/assets\/index-[^/?]+\.js(?:\?|$)/;

test.beforeEach(() => {
  test.skip(!(process.env.CI || process.env.E2E_USE_DIST), 'Uses the production module URLs.');
});

test.describe('mobile startup recovery', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });

  test('retries a failed entry request once and starts a run', async ({ page }) => {
    let requests = 0;
    await page.route(entryModule, (route) => ++requests === 1 ? route.abort() : route.continue());
    await page.goto('/');
    await expect(page.getByTestId('start-button')).toBeVisible({ timeout: 30000 });
    expect(requests).toBe(2);
    await expect(page).not.toHaveURL(/_runner_boot/);
    await startRun(page);
  });

  test('recovers once from a module error after the React app already loaded', async ({ page }) => {
    let retries = 0;
    page.on('request', request => {
      if (request.isNavigationRequest() && request.url().includes('_runner_boot=')) retries++;
    });
    await page.addInitScript(() => {
      if (new URL(location.href).searchParams.has('_runner_boot')) return;
      const originalMark = performance.mark.bind(performance);
      performance.mark = (name, options) => {
        if (name === 'tolove:scene-mounted') throw new TypeError('Importing a module script failed.');
        return originalMark(name, options);
      };
    });
    await page.goto('/');
    await expect(page.getByTestId('start-button')).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => retries).toBe(1);
    await expect(page).not.toHaveURL(/_runner_boot/);
    await startRun(page);
  });

  test('stops after one automatic retry and offers a manual retry', async ({ page }) => {
    let requests = 0;
    let serverAvailable = false;
    await page.route(entryModule, (route) => {
      requests++;
      return serverAvailable ? route.continue() : route.abort();
    });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Не вдалося завантажити гру' })).toBeVisible();
    expect(requests).toBe(2);
    serverAvailable = true;
    await page.getByRole('button', { name: 'Спробувати ще раз' }).tap();
    await expect(page.getByTestId('start-button')).toBeVisible({ timeout: 30000 });
    expect(requests).toBe(3);
  });
});

test('a controlling worker fetches fresh navigation online and can still boot offline', async ({ context, page }) => {
  await openRunner(page);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  const freshRequest = context.waitForEvent('request', (request) =>
    !!request.serviceWorker() && request.url().includes('?fresh-navigation-check=1'));
  await page.goto('/?fresh-navigation-check=1');
  await freshRequest;
  await expect(page.getByTestId('start-button')).toBeVisible({ timeout: 30000 });
  await context.setOffline(true);
  await page.goto('/?offline-navigation-check=1');
  await expect(page.getByTestId('start-button')).toBeVisible({ timeout: 30000 });
  await expect(gameCanvas(page)).toBeVisible();
});
