import { devices, expect, test } from '@playwright/test';
import { openRunner } from './support';

type AudioProbe = Window & { runnerAudio?: AudioContext[] };

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1 });

test('the start tap unlocks audio and page return resumes the same graph', async ({ page }) => {
    await page.addInitScript(() => {
        const probe = window as AudioProbe;
        const Original = window.AudioContext;
        probe.runnerAudio = [];
        window.AudioContext = class extends Original {
            constructor(options?: AudioContextOptions) {
                super(options);
                probe.runnerAudio?.push(this);
            }
        };
    });
    await openRunner(page);
    await page.getByTestId('start-button').tap();
    const contexts = () => page.evaluate(() => (window as AudioProbe).runnerAudio?.map(ctx => ctx.state));
    await expect.poll(contexts).toContain('running');
    const originalCount = (await contexts())!.length;
    await page.evaluate(async () => {
        const context = (window as AudioProbe).runnerAudio?.find(ctx => ctx.state === 'running');
        await context?.suspend();
        window.dispatchEvent(new Event('pageshow'));
    });
    await expect.poll(contexts).toContain('running');
    expect((await contexts())!.length).toBe(originalCount);
});
