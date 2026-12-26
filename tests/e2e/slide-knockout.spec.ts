import { expect, test } from '@playwright/test';
import type { GameState } from '../../store/storeTypes';
import { openRunner, startRun, state } from './support';

type QAWindow = Window & { __TOLOVERUNNER_STORE__: { getState: () => GameState }; knockoutProof?: { lives: number; text: string }; edgeProof?: { lives: number; invincible: boolean } };
type TestTrack = { requestChunk: (z: number, ...args: unknown[]) => void; callback: (data: Float32Array) => void };

test.use({ viewport: { width: 700, height: 530 } });

test('slide knocks out a weak cell; a wall graze hurts and a front hit is fatal', async ({ page }) => {
    await openRunner(page);
    await page.evaluate(() => {
        const browser = window as unknown as QAWindow;
        const { getState } = browser.__TOLOVERUNNER_STORE__;
        const s = getState();
        const generator = s.procGen as unknown as TestTrack;
        const request = generator.requestChunk.bind(generator);
        generator.requestChunk = function (z, ...args) {
            if (z !== 0) return request(z, ...args);
            this.callback(new Float32Array([
                11, 0, .33, -12, 0xffbd62, .66, 1.26,
                10, .68, 0, -25, 0xad79e8, 3.15, 1.4,
                10, 0, 0, -38, 0xad79e8, 3.15, 1.4,
            ]));
        };
        // Schedule keyboard input in the browser against distance, so Playwright
        // polling or a busy software renderer cannot make the test press too late.
        const key = (type: 'keydown' | 'keyup') =>
            window.dispatchEvent(new KeyboardEvent(type, { code: 'ArrowDown', key: 'ArrowDown', bubbles: true, cancelable: true }));
        let phase = 0;
        const watcher = window.setInterval(() => {
            const game = getState();
            if (game.status !== 'PLAYING') return;
            if (!browser.edgeProof && game.lives > 0 && game.lives < game.maxLives) {
                browser.edgeProof = { lives: game.lives, invincible: game.isInvincible };
            }
            if (phase === 0 && game.distance >= 7) { phase++; key('keydown'); }
            else if (phase === 1 && game.distance >= 14) { phase++; key('keyup'); }
            else if (phase === 2 && game.distance >= 20) { phase++; key('keydown'); }
            else if (phase === 3 && game.distance >= 27) { phase++; key('keyup'); window.clearInterval(watcher); }
        }, 20);
        const observer = new MutationObserver(() => {
            const text = document.querySelector('[data-testid="comic-quip"]')?.textContent ?? '';
            if (!text.includes('Збито! +50')) return;
            browser.knockoutProof = { lives: getState().lives, text };
            observer.disconnect();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    });
    await startRun(page);
    const initial = (await state(page)).maxLives;
    const proof = () => page.evaluate(() => (window as unknown as QAWindow).knockoutProof);
    await expect.poll(proof, { timeout: 45000 }).toMatchObject({ lives: initial, text: expect.stringMatching(/Збито! \+50/) });
    await expect.poll(() => page.evaluate(() => (window as unknown as QAWindow).edgeProof), { timeout: 35000 })
        .toEqual({ lives: initial - 1, invincible: true });
    await expect.poll(async () => (await state(page)).lives, { timeout: 35000 }).toBe(0);
    await expect(page.getByRole('dialog', { name: 'Забіг завершено' })).toBeVisible();
});
