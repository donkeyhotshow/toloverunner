import { devices, expect, test } from '@playwright/test';
import type { Camera, Scene } from 'three';
import type { GameState } from '../../store/storeTypes';
import { openRunner, startRun } from './support';

type Sample = {
    status: string; camera: [number,number,number]; angle: [number,number,number,number]; fov: number;
    yaw: number; distance: number; headToMouth: number | null; projectedHeadY: number | null; runnerVisible: boolean;
};
type QAWindow = Window & {
    __TOLOVERUNNER_SCENE__?: Scene;
    __TOLOVERUNNER_CAMERA__?: Camera & { fov?: number };
    __TOLOVERUNNER_STORE__?: { getState(): GameState };
    cinema?: Sample[];
};

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1 });

test('camera closes in on the hero, matches chase, then follows the real mouth entry', async ({ page }, info) => {
    test.skip(!process.env.CI && !process.env.E2E_USE_DIST, 'Requires production QA build.');
    await openRunner(page, '/?qaGoal=12');
    await page.evaluate(() => {
        const qa = window as QAWindow;
        const samples = qa.cinema = [] as Sample[];
        const sample = () => {
            const state = qa.__TOLOVERUNNER_STORE__?.getState();
            const cam = qa.__TOLOVERUNNER_CAMERA__;
            const scene = qa.__TOLOVERUNNER_SCENE__;
            const runner = scene?.getObjectByName('PlayerController');
            const head = runner?.getObjectByName('RunnerHead');
            const mouth = scene?.getObjectByName('EggMouth');
            const heading = runner?.getObjectByName('RunnerHeading');
            if (state && cam && runner && heading && ['COUNTDOWN','PLAYING','FINISHING'].includes(state.status)) {
                const headPosition = head?.getWorldPosition(cam.position.clone());
                const headToMouth = headPosition && mouth
                    ? headPosition.distanceTo(mouth.getWorldPosition(cam.position.clone())) : null;
                const projectedHeadY = headPosition?.project(cam).y ?? null;
                samples.push({
                    status: state.status, distance: state.distance, camera: cam.position.toArray(),
                    angle: cam.quaternion.toArray(), fov: cam.fov ?? 0, yaw: heading.rotation.y,
                    headToMouth, projectedHeadY, runnerVisible: runner.visible,
                });
            }
            if (samples.length < 700 && state?.status !== 'VICTORY') requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
    });
    await page.getByTestId('start-button').tap();
    await expect.poll(() => page.evaluate(() => (window as QAWindow).cinema?.some(s => s.status === 'COUNTDOWN' && s.fov < 53))).toBe(true);
    await page.screenshot({ path: info.outputPath('cinematic-open.png') });
    await expect(page.getByTestId('finish-cinematic')).toBeVisible({timeout: 35000});
    await expect.poll(() => page.evaluate(() => (window as QAWindow).cinema?.some(s => s.status === 'FINISHING' && s.camera[2] < 0))).toBe(true);
    await page.screenshot({ path: info.outputPath('cinematic-finish.png') });
    await expect(page.getByTestId('victory-screen')).toBeVisible({timeout: 35000});

    const samples = await page.evaluate(() => (window as QAWindow).cinema ?? []);
    const opening = samples.filter(s => s.status === 'COUNTDOWN');
    const playing = samples.filter(s => s.status === 'PLAYING');
    const finish = samples.filter(s => s.status === 'FINISHING');
    expect(opening.some(s => s.yaw > 2.9 && s.camera[2] < 6)).toBe(true);
    expect(opening.every(s => s.distance === 0)).toBe(true);
    const gap = (a: Sample, b: Sample) => Math.hypot(...a.camera.map((v,i) => v - b.camera[i]!));
    const tilt = (a: Sample, b: Sample) => Math.abs(a.angle.reduce((dot, v, i) => dot + v * b.angle[i]!, 0));
    expect(gap(opening.at(-1)!, playing[0]!)).toBeLessThan(.35);
    expect(tilt(playing.at(-1)!, finish[0]!)).toBeGreaterThan(.995);
    expect(gap(playing.at(-1)!, finish[0]!)).toBeLessThan(.4);
    expect(finish.some(s => s.runnerVisible && (s.headToMouth ?? Infinity) < .55)).toBe(true);
    expect(finish.filter(s => s.runnerVisible).every(s => Math.abs(s.projectedHeadY ?? Infinity) < 1)).toBe(true);
    expect(finish.some(s => !s.runnerVisible)).toBe(true);
});

test('reduced motion skips the finale and saves only one result', async ({ page }) => {
    test.skip(!process.env.CI && !process.env.E2E_USE_DIST, 'Requires production QA build.');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openRunner(page, '/?qaGoal=12');
    await startRun(page);
    await expect(page.getByTestId('victory-screen')).toBeVisible({timeout: 35000});
    expect(await page.evaluate(() => ({
        skipped: performance.getEntriesByName('tolove:finish-scene-skipped').length,
        dive: performance.getEntriesByName('tolove:egg-entry').length,
        wins: JSON.parse(localStorage.getItem('toloverunner_v2') ?? '{}').stats?.wins,
    }))).toEqual({ skipped: 1, dive: 0, wins: 1 });
});
