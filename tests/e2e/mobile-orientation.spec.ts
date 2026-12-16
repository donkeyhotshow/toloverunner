import { devices, expect, test } from '@playwright/test';
import { openRunner, startRun } from './support';

test.use({
    ...devices['iPhone 13'],
    defaultBrowserType: 'chromium',
    video: 'off',
    deviceScaleFactor: 1,
});

test('mobile HUD remains inside the viewport through portrait-landscape rotation', async ({ page }) => {
    await openRunner(page);
    await startRun(page);

    const score = page.getByTestId('score-panel');
    const course = page.getByRole('progressbar', { name: 'Дистанція до фінішу' });
    const pause = page.getByTestId('pause-button');
    const dash = page.getByTestId('dash-button');

    const assertHudFits = async (width: number, height: number) => {
        await expect(score).toBeVisible();
        await expect(course).toBeVisible();
        await expect(pause).toBeVisible();
        await expect(dash).toBeVisible();

        const [scoreBox, courseBox, pauseBox, dashBox] = await Promise.all([
            score.boundingBox(),
            course.boundingBox(),
            pause.boundingBox(),
            dash.boundingBox(),
        ]);

        expect(scoreBox).not.toBeNull();
        expect(courseBox).not.toBeNull();
        expect(pauseBox).not.toBeNull();
        expect(dashBox).not.toBeNull();

        expect(scoreBox!.x).toBeGreaterThanOrEqual(0);
        expect(scoreBox!.y).toBeGreaterThanOrEqual(0);
        expect(courseBox!.x).toBeGreaterThan(scoreBox!.x);
        expect(courseBox!.x + courseBox!.width).toBeLessThan(pauseBox!.x);
        expect(pauseBox!.x + pauseBox!.width).toBeLessThanOrEqual(width);
        expect(dashBox!.x).toBeGreaterThanOrEqual(0);
        expect(dashBox!.x + dashBox!.width).toBeLessThanOrEqual(width);
        expect(dashBox!.y + dashBox!.height).toBeLessThanOrEqual(height);
    };

    await assertHudFits(390, 844);

    await page.setViewportSize({ width: 844, height: 390 });
    await assertHudFits(844, 390);

    await page.setViewportSize({ width: 390, height: 844 });
    await assertHudFits(390, 844);
});
