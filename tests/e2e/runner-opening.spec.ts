import { devices, expect, test } from '@playwright/test';
import type { Scene } from 'three';
import type { GameState } from '../../store/storeTypes';
import { openRunner, state } from './support';

type Sample = { yaw: number; face: boolean; distance: number; lane: number; status: string };
type ProbeWindow = Window & {
  __TOLOVERUNNER_SCENE__?: Scene;
  __TOLOVERUNNER_STORE__?: { getState(): GameState };
  openingSamples?: Sample[];
};

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1 });

test('reveals the face, turns in place, then starts behind the player', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (message.type() === 'error' && /WebGLProgram|shader error/i.test(message.text())) errors.push(message.text());
    });
    await openRunner(page);
    await page.evaluate(() => {
        const win = window as ProbeWindow;
        const samples = win.openingSamples = [] as Sample[];
        const frame = () => {
            const s = win.__TOLOVERUNNER_STORE__?.getState();
            const heading = win.__TOLOVERUNNER_SCENE__?.getObjectByName('RunnerHeading');
            const face = win.__TOLOVERUNNER_SCENE__?.getObjectByName('RunnerFaceForward');
            if (s && heading && face && ['COUNTDOWN', 'PLAYING'].includes(s.status)) {
                samples.push({ yaw: heading.rotation.y, face: face.visible, distance: s.distance, lane: s.localPlayerState.lane, status: s.status });
            }
            if (samples.length < 180 && !(s?.status === 'PLAYING' && s.distance > 5)) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
    });
    await page.getByTestId('start-button').tap();
    await expect(page.getByTestId('countdown')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => page.evaluate(() => (window as ProbeWindow).openingSamples?.some(s => s.face && s.yaw > 2.9)), {timeout: 15000}).toBe(true);
    await page.screenshot({path: info.outputPath('opening-face.png')});
    await expect.poll(async () => (await state(page)).distance, {timeout: 30000}).toBeGreaterThan(1);
    const all = await page.evaluate(() => (window as ProbeWindow).openingSamples ?? []);
    const pre = all.filter(s => s.status === 'COUNTDOWN');
    expect(pre.some(s => s.face && s.yaw > 2.9)).toBe(true);
    expect(pre.some(s => s.yaw > .2 && s.yaw < 2.9)).toBe(true);
    expect(pre.every(s => s.distance === 0 && s.lane === 0)).toBe(true);
    const playing = all.find(s => s.status === 'PLAYING' && s.distance > 0);
    expect(playing).toMatchObject({ yaw: 0, face: false, lane: 0 });
    expect(errors).toEqual([]);
    await page.screenshot({path: info.outputPath('opening-chase.png')});
});
