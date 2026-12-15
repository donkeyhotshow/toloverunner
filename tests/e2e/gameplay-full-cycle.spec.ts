import { test, expect } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('pause freezes progress; resuming keeps the same course and position', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  await expect.poll(async () => (await state(page)).distance, { timeout: 30000 }).toBeGreaterThan(1);
  await page.keyboard.press('ArrowRight');
  await page.getByTestId('pause-button').click();
  await expect(page.getByTestId('pause-screen')).toBeVisible();
  const paused = await state(page);
  await page.waitForTimeout(300);
  expect(await state(page)).toEqual(paused);
  await page.getByTestId('resume-button').click();
  await expect.poll(async () => (await state(page)).distance, { timeout: 30000 }).toBeGreaterThan(paused.distance);
  expect((await state(page)).seed).toBe(paused.seed);
  expect((await state(page)).lane).toBe(paused.lane);
});

test('loss displays the result and retry starts a new run', async ({ page }) => {
  await openRunner(page);
  await startRun(page);
  const seed = (await state(page)).seed;
  await page.evaluate(() => {
    const debug = (window as any).__TOLOVERUNNER_STORE__;
    debug.setState({ lives: 1, isInvincible: false, isImmortalityActive: false, shieldActive: false });
    debug.getState().takeDamage();
  });
  await expect(page.getByTestId('game-over')).toBeVisible({timeout: 45000});
  await page.getByTestId('retry-button').click();
  await expect(page.getByTestId('hud')).toHaveAttribute('data-status','PLAYING', {timeout: 45000});
  expect((await state(page)).seed).not.toBe(seed);
  expect((await state(page)).lives).toBe((await state(page)).maxLives);
});

test('running across the finish triggers and persists victory', async ({ page }) => {
  test.skip(!process.env.CI && !process.env.E2E_USE_DIST, 'Requires production QA build.');
  await openRunner(page, '/?qaGoal=12');
  await startRun(page);
  await expect(page.getByTestId('finish-cinematic')).toBeVisible({ timeout: 60000 });
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('toloverunner_v2') ?? '{}').stats?.wins)).toBe(1);
  await expect(page.getByTestId('victory-screen')).toBeVisible({ timeout: 60000 });
  const finishMarks = await page.evaluate(() => performance.getEntriesByType('mark').map(mark => mark.name)
    .filter(name => ['tolove:finish-scene-start', 'tolove:egg-entry', 'tolove:finish-scene-end'].includes(name)));
  expect(finishMarks).toEqual(['tolove:finish-scene-start', 'tolove:egg-entry', 'tolove:finish-scene-end']);
  const tape = page.getByTestId('finish-strip').locator('.strip-finish-tape').first();
  await expect(tape).toHaveCSS('animation-name', 'strip-tape-left');
  const result = await state(page);
  expect(result.status).toBe('VICTORY');
  expect(result.distance).toBeGreaterThanOrEqual(12);
  expect(result.lives).toBeGreaterThan(0);
  await expect(page.getByTestId('distance-record')).toHaveText(/Новий рекорд · 12 м/);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('menu-distance-record')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('toloverunner_v2') ?? '{}').stats?.bestRunDistance)).toBe(12);
  await expect.poll(() => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').stats?.wins ?? 0, 'toloverunner_v2')).toBe(1);
});
