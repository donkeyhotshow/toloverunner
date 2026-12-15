import { devices, expect, test } from '@playwright/test';
import type { GameState } from '../../store/storeTypes';
import { openRunner, startRun, state } from './support';

type QAWindow = Window & { __TOLOVERUNNER_STORE__: { getState: () => GameState } };

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1, viewport: { width: 320, height: 650 } });

test('comic HUD fits a small screen, tells a dash joke and draws the impact burst', async ({ page }) => {
    await openRunner(page);
    await startRun(page);
    await expect(page.getByTestId('health')).toBeVisible();
    const distance = page.getByRole('progressbar', { name: 'Дистанція до фінішу' });
    await expect(distance).toBeVisible();
    const pause = page.getByTestId('pause-button');
    const score = page.getByTestId('score');
    const a = (await score.boundingBox())!;
    const b = (await distance.boundingBox())!;
    const c = (await pause.boundingBox())!;
    expect(a.x + a.width).toBeLessThan(b.x);
    expect(b.x + b.width).toBeLessThan(c.x);
    expect(c.x + c.width).toBeLessThanOrEqual(320);
    expect(c.height).toBeGreaterThanOrEqual(44);

    await expect.poll(async () => (await state(page)).clock, { timeout: 30000 }).toBeGreaterThan(1);
    const dash = page.getByTestId('dash-button');
    await dash.tap();
    await expect(dash).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByTestId('comic-quip')).toHaveText(/Турбо|обмеження швидкості/);
    await expect(dash).toHaveAttribute('aria-disabled', 'false', { timeout: 30000 });

    const result = await page.evaluate(() => new Promise<string>((resolve, reject) => {
        const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
        const observer = new MutationObserver(() => {
            const hit = document.querySelector('[data-testid="comic-impact"]');
            if (!hit) return;
            observer.disconnect();
            clearTimeout(timeout);
            resolve(`${hit.querySelector('strong')?.textContent}:${getComputedStyle(hit).animationName}`);
        });
        observer.observe(document.body, { subtree: true, childList: true });
        const timeout = window.setTimeout(() => { observer.disconnect(); reject(new Error('Impact layer missing')); }, 7000);
        store.getState().takeDamage();
    }));
    expect(result).toBe('БАЦ!:strip-impact-in');
});
