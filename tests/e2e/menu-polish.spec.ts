import { devices, expect, test } from '@playwright/test';
import type { GameState } from '../../store/storeTypes';
import { openRunner, startRun } from './support';

type QAWindow = Window & { __TOLOVERUNNER_STORE__: { getState: () => GameState } };

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1 });

test('short landscape keeps the cover, shop and Zen pause usable', async ({ page }) => {
    await page.setViewportSize({ width: 667, height: 375 });
    await openRunner(page);
    await expect(page.getByTestId('start-button')).toBeInViewport();
    await page.getByTestId('shop-button').tap();
    const shop = page.getByRole('dialog', { name: 'Лабораторія' });
    await expect(shop.getByRole('heading', { name: 'Лабораторія' })).toBeFocused();
    await expect(shop.getByTestId('buy-MAX_LIFE')).toBeDisabled();
    await shop.getByTestId('shop-back').tap();
    await page.getByRole('button', { name: 'Без інтерфейсу' }).tap();
    await startRun(page);
    await expect(page.getByTestId('hud')).toBeHidden();
    await page.getByTestId('pause-button').tap();
    const pause = page.getByRole('dialog', { name: 'Пауза' });
    await expect(pause.getByRole('heading')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(pause.getByRole('button', { name: 'До меню' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(pause.getByTestId('resume-button')).toBeFocused();
    await pause.getByTestId('resume-button').tap();
    await expect(page.getByTestId('dash-button')).toBeVisible();
});

test('tiny portrait keeps the maximum score legible and the defeat buttons reachable', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 430 });
    await openRunner(page);
    await startRun(page);
    const maxScore = 9_999_999; // Keep in sync with GAMEPLAY_CONFIG.MAX_SCORE.
    await page.evaluate((scoreLimit) => {
        // Exercise the real score ceiling; larger values are intentionally clamped.
        const qa = window as unknown as QAWindow & { __TOLOVERUNNER_STORE__: { setState: (patch: object) => void } };
        qa.__TOLOVERUNNER_STORE__.setState({ score: scoreLimit });
    }, maxScore);
    const score = page.getByTestId('score');
    await expect(score).toHaveAttribute('aria-label', /9\s*999\s*999/);
    await expect(score).toHaveText(/10\s*млн/);
    const progress = page.getByRole('progressbar', { name: 'Дистанція до фінішу' });
    expect((await score.boundingBox())!.x + (await score.boundingBox())!.width).toBeLessThan((await progress.boundingBox())!.x);
    await page.evaluate(() => {
        const qa = window as unknown as QAWindow & { __TOLOVERUNNER_STORE__: { setState: (patch: object) => void } };
        qa.__TOLOVERUNNER_STORE__.setState({ lives: 1, isInvincible: false });
        qa.__TOLOVERUNNER_STORE__.getState().takeDamage();
    });
    const result = page.getByRole('dialog', { name: 'Забіг завершено' });
    await expect(result).toBeVisible({ timeout: 15000 });
    const home = result.getByRole('button', { name: 'До меню' });
    await home.scrollIntoViewIfNeeded();
    await expect(home).toBeInViewport();
    await home.tap();
    await expect(page.getByTestId('comic-cover')).toBeVisible();
});
