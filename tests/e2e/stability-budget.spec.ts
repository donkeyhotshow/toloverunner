import { devices, expect, test } from '@playwright/test';
import { gameCanvas, openRunner, startRun, state } from './support';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off' });

test('blocked storage does not stop play, repeated restarts or pause/resume', async ({ page }) => {
    const exceptions: string[] = [];
    page.on('pageerror', error => exceptions.push(error.message));
    await page.addInitScript(() => {
        for (const method of ['getItem', 'setItem', 'removeItem']) {
            Object.defineProperty(Storage.prototype, method, {
                configurable: true,
                value() { throw new DOMException('Disabled for QA', 'SecurityError'); },
            });
        }
    });
    await openRunner(page);
    for (let run = 0; run < 2; run++) {
        await startRun(page);
        await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(0);
        await page.getByTestId('pause-button').tap();
        await expect(page.getByTestId('pause-screen')).toBeVisible();
        await page.getByTestId('resume-button').tap();
        await expect(page.getByTestId('pause-screen')).toBeHidden();
        await page.getByTestId('pause-button').tap();
        await page.getByTestId('pause-screen').getByRole('button', { name: /до меню/i }).tap();
        await expect(page.getByTestId('start-button')).toBeVisible();
    }
    expect(exceptions).toEqual([]);
});

test('coarse pointer renderer stays near CSS-pixel resolution despite high device DPR', async ({ page }) => {
    await openRunner(page);
    await startRun(page);
    const dimensions = await gameCanvas(page).evaluate((canvas: HTMLCanvasElement) => {
        const box = canvas.getBoundingClientRect();
        return { effectiveDpr: canvas.width / box.width, nativeDpr: window.devicePixelRatio };
    });
    expect(dimensions.nativeDpr).toBeGreaterThan(1);
    expect(dimensions.effectiveDpr).toBeLessThanOrEqual(1.1);
});

test('a hidden run remains paused when the page becomes visible', async ({ page }) => {
    await openRunner(page);
    await startRun(page);
    await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, value: true });
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByTestId('pause-screen')).toBeVisible();
    const frozen = await state(page);
    await page.evaluate(() => {
        Reflect.deleteProperty(document, 'hidden');
        document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect(page.getByTestId('pause-screen')).toBeVisible();
    expect(await state(page)).toEqual(frozen);
    await page.getByTestId('resume-button').tap();
    await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(frozen.distance);
});
