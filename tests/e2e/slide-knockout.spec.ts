import { expect, test } from '@playwright/test';
import type { GameState } from '../../store/storeTypes';
import { openRunner, startRun, state } from './support';

type QAWindow = Window & { __TOLOVERUNNER_STORE__: { getState: () => GameState } };
type TestTrack = { requestChunk: (z: number, ...args: unknown[]) => void; callback: (data: Float32Array) => void };

test.use({ viewport: { width: 700, height: 530 } });

test('a real grounded slide knocks out a weak cell but not a tall wall', async ({ page }) => {
    await openRunner(page);
    await page.evaluate(() => {
        const s = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__.getState();
        const generator = s.procGen as unknown as TestTrack;
        const request = generator.requestChunk.bind(generator);
        generator.requestChunk = function (z, ...args) {
            if (z !== 0) return request(z, ...args);
            this.callback(new Float32Array([
                11, 0, .33, -12, 0xffbd62, .66, 1.26,
                10, 0, 0, -25, 0xad79e8, 3.15, 1.4,
            ]));
        };
    });
    await startRun(page);
    const initial = (await state(page)).lives;
    await expect.poll(async () => (await state(page)).distance, { timeout: 35000 }).toBeGreaterThan(8);
    await page.keyboard.down('ArrowDown');
    await expect(page.getByTestId('comic-quip')).toHaveText(/Збито! \+50/, { timeout: 15000 });
    expect((await state(page)).lives).toBe(initial);
    await page.keyboard.up('ArrowDown');

    await expect.poll(async () => (await state(page)).distance, { timeout: 35000 }).toBeGreaterThan(21);
    await page.keyboard.down('ArrowDown');
    await expect.poll(async () => (await state(page)).lives, { timeout: 16000 }).toBe(initial - 1);
    await page.keyboard.up('ArrowDown');
});
