import { expect, test } from '@playwright/test';
import { openRunner, startRun, state } from './support';

type Store = { getState: () => Record<string, unknown> & { takeDamage: () => void; restartGame: () => void }; setState: (s: Record<string, unknown>) => void };
const store = '__TOLOVERUNNER_STORE__';

test('dying and restarting repeatedly starts every run from a clean state without runtime errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await openRunner(page);
    await startRun(page);

    for (let cycle = 0; cycle < 3; cycle++) {
        await expect.poll(async () => (await state(page)).clock, { timeout: 30000 }).toBeGreaterThan(0.5);
        await page.evaluate(name => {
            const s = (window as unknown as Record<string, Store>)[name];
            // Dirty the run so the restart has something to reset, then die on the next hit.
            s.setState({ combo: 40, multiplier: 5, magnetActive: true, magnetTimer: 8, shieldActive: false, shieldTimer: 0, isInvincible: false, invincibilityTimer: 0, lives: 1 });
            s.getState().takeDamage();
        }, store);
        await expect(page.getByTestId('hud')).toHaveAttribute('data-status', 'GAME_OVER', { timeout: 20000 });
        await page.evaluate(name => (window as unknown as Record<string, Store>)[name].getState().restartGame(), store);
        await expect(page.getByTestId('hud')).toHaveAttribute('data-status', 'PLAYING', { timeout: 45000 });
        const fresh = await page.evaluate(name => {
            const g = (window as unknown as Record<string, Store>)[name].getState() as Record<string, number | boolean>;
            return { lives: g.lives, maxLives: g.maxLives, combo: g.combo, multiplier: g.multiplier, shield: g.shieldActive, magnet: g.magnetActive, distance: g.distance, invincible: g.isInvincible, deathTimer: g.deathTimer };
        }, store);
        expect(fresh.lives).toBe(fresh.maxLives);
        expect(fresh.combo).toBe(0);
        expect(fresh.multiplier).toBe(1);
        expect(fresh.shield).toBe(false);
        expect(fresh.magnet).toBe(false);
        // A few metres may already be covered by the time PLAYING is observed on a slow runner.
        expect(fresh.distance).toBeLessThan(30);
        expect(fresh.deathTimer).toBe(0);
    }
    expect(errors).toEqual([]);
});
