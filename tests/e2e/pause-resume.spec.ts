import { expect, test } from '@playwright/test';
import { openRunner, startRun, state } from './support';

type Snap = { status: string; distance: number; clock: number; score: number; shield: number; magnet: number; speedBoost: number; combo: number; comboTimer: number; lives: number };

const snap = (page: import('@playwright/test').Page) => page.evaluate((): Snap => {
    const s = (window as unknown as { __TOLOVERUNNER_STORE__: { getState: () => Record<string, number | string> } }).__TOLOVERUNNER_STORE__.getState();
    return {
        status: String(s.status), distance: Number(s.distance), clock: Number(s.gameClock), score: Number(s.score),
        shield: Number(s.shieldTimer), magnet: Number(s.magnetTimer), speedBoost: Number(s.speedBoostTimer),
        combo: Number(s.combo), comboTimer: Number(s.comboTimer), lives: Number(s.lives),
    };
});

test('pause freezes run state and timers, resume continues without losing bonuses', async ({ page }) => {
    await openRunner(page);
    await startRun(page);
    await expect.poll(async () => (await state(page)).clock, { timeout: 30000 }).toBeGreaterThan(1);
    await page.evaluate(() => {
        const store = (window as unknown as { __TOLOVERUNNER_STORE__: { getState: () => Record<string, () => void> } }).__TOLOVERUNNER_STORE__;
        store.getState().activateShield();
        store.getState().activateMagnet();
        store.getState().activateSpeedBoost();
    });
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('hud')).toHaveAttribute('data-status', 'PAUSED');
    const paused = await snap(page);
    await page.waitForTimeout(3000);
    const later = await snap(page);
    expect(later.status).toBe('PAUSED');
    expect(later.distance).toBe(paused.distance);
    expect(later.clock).toBe(paused.clock);
    expect(later.score).toBe(paused.score);
    expect(later.shield).toBe(paused.shield);
    expect(later.magnet).toBe(paused.magnet);
    expect(later.speedBoost).toBe(paused.speedBoost);
    expect(later.comboTimer).toBe(paused.comboTimer);
    expect(later.lives).toBe(paused.lives);

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('hud')).toHaveAttribute('data-status', 'PLAYING');
    await expect.poll(async () => (await snap(page)).clock, { timeout: 15000 }).toBeGreaterThan(paused.clock);
    const resumed = await snap(page);
    expect(resumed.shield).toBeGreaterThan(0);
    expect(resumed.magnet).toBeGreaterThan(0);
    expect(resumed.distance).toBeGreaterThanOrEqual(paused.distance);
});
