import { devices, expect, test } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1 });

test('mobile swipes change lanes; touch slide survives multiple simulation frames', async ({ page, context }) => {
  await openRunner(page);
  await startRun(page);
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(0);

  const cdp = await context.newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: {x: number; y: number}[] = []) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  async function swipe(x1: number, x2: number) {
    await send('touchStart', [{ x: x1, y: 390 }]);
    await send('touchMove', [{ x: x2, y: 390 }]);
    await send('touchEnd');
  }

  await swipe(130, 235);
  await expect.poll(async () => (await state(page)).lane).toBe(1);
  await swipe(235, 130);
  await expect.poll(async () => (await state(page)).lane).toBe(0);

  const box = await page.getByTestId('touch-slide').boundingBox();
  expect(box).not.toBeNull();
  await send('touchStart', [{ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }]);
  await expect.poll(async () => (await state(page)).sliding, { intervals: [25, 40, 60] }).toBe(true);
  const startedAt = (await state(page)).clock;
  await expect.poll(async () => {
    const current = await state(page);
    return current.sliding && current.clock >= startedAt + 0.067;
  }, { intervals: [30, 40, 60] }).toBe(true);
  await send('touchEnd');
  await expect.poll(async () => (await state(page)).sliding).toBe(false);
});

test('touch jump reaches a playable height and pause freezes travel', async ({ page, context }) => {
  await openRunner(page);
  await startRun(page);
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(0);

  const box = await page.getByTestId('touch-jump').boundingBox();
  expect(box).not.toBeNull();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }] });
  await expect.poll(async () => (await state(page)).height, { intervals: [25, 50, 80] }).toBeGreaterThan(0.65);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.getByTestId('pause-button').tap();
  const paused = await state(page);
  await page.waitForTimeout(250);
  expect(await state(page)).toEqual(paused);
  await page.getByTestId('resume-button').tap();
  await expect.poll(async () => (await state(page)).distance).toBeGreaterThan(paused.distance);
});


test('a downward swipe performs one timed slide and returns to running', async ({ page, context }) => {
  await openRunner(page);
  await startRun(page);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 195, y: 315 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 195, y: 415 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await state(page)).sliding, { intervals: [25, 40, 60] }).toBe(true);
  await expect.poll(async () => (await state(page)).sliding).toBe(false);
});
