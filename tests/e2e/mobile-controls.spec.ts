import { devices, expect, test } from '@playwright/test';
import { openRunner, startRun, state } from './support';
import { setupTouches } from './swipes';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1 });

test('a horizontal swipe commits before release and moves only one lane per touch', async ({ page, context }) => {
    await openRunner(page);
    await startRun(page);
    await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(0);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await state(page)).lane).toBe(-1);
    const t = await setupTouches(page, context);
    await t.begin(130, 390);
    await t.move(185, 390);
    await expect.poll(async () => (await state(page)).lane).toBe(0);
    await t.move(280, 390);
    await t.end();
    expect((await state(page)).lane).toBe(0);
    await t.swipe(130, 390, 234, 390);
    await expect.poll(async () => (await state(page)).lane).toBe(1);
    await expect(page.getByTestId('touch-controls')).toHaveCount(0);
});

test('upward swipe jumps and pause freezes travel', async ({ page, context }) => {
    await openRunner(page);
    await startRun(page);
    const t = await setupTouches(page, context);
    await t.swipe(195, 440, 195, 337);
    await expect.poll(async () => (await state(page)).height, { intervals: [25, 50, 80] }).toBeGreaterThan(.65);
    await page.getByTestId('pause-button').tap();
    const paused = await state(page);
    await page.waitForTimeout(250);
    expect(await state(page)).toEqual(paused);
    await page.getByTestId('resume-button').tap();
    await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(paused.distance);
});

test('downward swipe performs a timed slide and tapping the track does not jump', async ({ page, context }) => {
    await openRunner(page);
    await startRun(page);
    const t = await setupTouches(page, context);
    await t.begin(195, 330);
    await t.end();
    expect((await state(page)).height).toBe(0);
    await t.swipe(195, 315, 195, 415);
    await expect.poll(async () => (await state(page)).sliding, { intervals: [25, 40, 60] }).toBe(true);
    await expect.poll(async () => (await state(page)).sliding).toBe(false);
});
