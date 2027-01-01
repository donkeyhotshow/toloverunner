import { devices, expect, test } from '@playwright/test';
import type { GameState } from '../../store/storeTypes';
import { openRunner, startRun, state } from './support';

type QAWindow = Window & { __TOLOVERUNNER_STORE__: { getState: () => GameState; setState: (state: Partial<GameState>) => void } };

test.use({ ...devices['iPhone 13'], defaultBrowserType: 'chromium', video: 'off', deviceScaleFactor: 1, viewport: { width: 320, height: 650 } });

test('comic HUD fits a small screen, keeps bonus stickers apart and replaces moment captions', async ({ page }, info) => {
    await openRunner(page);
    await startRun(page);
    await expect(page.getByTestId('health')).toBeVisible();
    const distance = page.getByRole('progressbar', { name: 'Дистанція до фінішу' });
    await expect(distance).toBeVisible();
    const pause = page.getByTestId('pause-button');
    const score = page.getByTestId('score');
    const scorePanel = page.getByTestId('score-panel');
    const a = (await score.boundingBox())!;
    const b = (await distance.boundingBox())!;
    const c = (await pause.boundingBox())!;
    expect(a.x + a.width).toBeLessThan(b.x);
    expect(b.x + b.width).toBeLessThan(c.x);
    expect(c.x + c.width).toBeLessThanOrEqual(320);
    expect(c.height).toBeGreaterThanOrEqual(44);

    await expect.poll(async () => (await state(page)).clock, { timeout: 30000 }).toBeGreaterThan(1);
    await page.evaluate(() => {
        const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
        const game = store.getState();
        game.activateShield();
        game.activateMagnet();
        game.activateSpeedBoost();
        (store as unknown as { setState: (state: Partial<GameState>) => void }).setState({
            // COUNTDOWN keeps the HUD rendered while stopping normal run updates. The
            // player controller calls startGameplay() as soon as the runner pose is ready,
            // which resets every power-up; stub it so the freeze does not race with
            // rendering speed (flaky on slow/software GL).
            startGameplay: () => undefined,
            status: 'COUNTDOWN' as GameState['status'],
            combo: 188,
            multiplier: 14,
        });
    });
    const shield = page.getByTestId('powerup-shield');
    const magnet = page.getByTestId('powerup-magnet');
    const speed = page.getByTestId('powerup-speed');
    const combo = page.getByTestId('comic-combo');
    const scoreMultiplier = page.getByTestId('score-multiplier');
    await expect.poll(async () => page.evaluate(() => {
        const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
        const rendered = document.querySelector('[data-testid="score-multiplier"]')?.textContent;
        return rendered === `×${store.getState().multiplier}`;
    })).toBe(true);
    await expect(scoreMultiplier).toBeVisible();
    await expect(combo).toContainText('188 комбо');
    await expect(combo).not.toContainText(/×\d+/);
    const scoreBox = (await score.boundingBox())!;
    const multiplierBox = (await scoreMultiplier.boundingBox())!;
    expect(multiplierBox.y).toBeGreaterThan(scoreBox.y + scoreBox.height - 1);
    await expect(scorePanel.getByTestId('score-multiplier')).toBeVisible();
    await expect(magnet).toBeVisible();
    await expect(speed).toBeVisible();
    expect(await page.getByTestId('powerup-stack').evaluate(e => getComputedStyle(e).gap)).toBe('5px');
    // Measure after entrance transforms complete. The stack's authored CSS gap is 5px,
    // and the measured inter-item gaps must match that rendered layout.
    await Promise.all([shield, magnet, speed].map(locator => locator.evaluate(async element => {
        await Promise.all(element.getAnimations().map(animation => animation.finished.catch(() => undefined)));
    })));
    const [sb, mb, vb] = (await Promise.all([shield, magnet, speed].map(locator => locator.boundingBox())))!;
    const scorePanelBox = (await scorePanel.boundingBox())!;
    expect(mb!.y - sb!.y - sb!.height).toBeCloseTo(5, 0);
    expect(vb!.y - mb!.y - mb!.height).toBeCloseTo(5, 0);
    // Combo is intentionally inline inside the score panel; bonus chips occupy
    // the next grid row and must clear the entire panel vertically.
    expect(mb!.y).toBeGreaterThanOrEqual(scorePanelBox.y + scorePanelBox.height + 4);
    await expect(page.getByText(/МАГНІТ/)).toHaveCount(0);
    await page.screenshot({ path: info.outputPath('hud-320.png') });
    const dash = page.getByTestId('dash-button');
    await page.evaluate(() => {
        const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
        (store as unknown as { setState: (state: Partial<GameState>) => void }).setState({ status: 'PLAYING' as GameState['status'], dashCooldown: 0 });
    });
    await dash.tap();
    await expect(dash).toHaveAttribute('aria-disabled', 'true');
    // The context panel is transient: read its text and geometry in one atomic step so a
    // slow frame between separate assertions cannot let it expire (flaky on software GL).
    let captured: { text: string; x: number; width: number } | null = null;
    await expect.poll(async () => {
        captured = await page.evaluate(() => {
            const panel = document.querySelector('[data-testid="comic-context-panel"]');
            const quip = document.querySelector('[data-testid="comic-quip"]');
            if (!panel || !quip) return null;
            const rect = panel.getBoundingClientRect();
            return { text: quip.textContent ?? '', x: rect.x, width: rect.width };
        });
        return captured !== null;
    }, { timeout: 5000, intervals: [16, 16, 32, 50] }).toBe(true);
    const comicPanel = captured as unknown as { text: string; x: number; width: number };
    expect(comicPanel.text).toMatch(/Турбо|обмеження швидкості|форсаж|Гальма|біохімічний|Вчасно!|поцілунок|промахнувся|волосинку|в титри|Антитіла|Броня|Імунітет|аргумент|Гени|тяжіння|Колекція|Магнітний|перешкод/i);
    expect(comicPanel.width).toBeLessThanOrEqual(140);
    expect(comicPanel.width).toBeGreaterThan(100);
    expect(comicPanel.x).toBeGreaterThanOrEqual(0);
    expect(comicPanel.x + comicPanel.width).toBeLessThanOrEqual(160);

    const result = await page.evaluate(() => new Promise<{ content: string; duration: string; endsHidden: boolean }>((resolve, reject) => {
        const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
        let shown: { content: string; duration: string; endsHidden: boolean } | undefined;
        const observer = new MutationObserver(() => {
            const hit = document.querySelector('[data-testid="comic-quip"][data-kind="impact"]');
            if (hit) {
                const animation = hit.getAnimations()[0];
                const frames = animation?.effect instanceof KeyframeEffect ? animation.effect.getKeyframes() : [];
                shown ??= {
                    content: hit.textContent ?? '',
                    duration: getComputedStyle(hit).animationDuration,
                    endsHidden: String(frames.at(-1)?.opacity) === '0' && getComputedStyle(hit).animationFillMode === 'both',
                };
                return;
            }
            if (!shown) return;
            observer.disconnect();
            clearTimeout(timeout);
            resolve(shown);
        });
        observer.observe(document.body, { subtree: true, childList: true });
        const timeout = window.setTimeout(() => { observer.disconnect(); reject(new Error('Impact layer missing')); }, 7000);
        (store as unknown as { setState: (state: Partial<GameState>) => void }).setState({ shieldActive: false, speedBoostActive: false, speedBoostTimer: 0, isImmortalityActive: false, isInvincible: false, isDashing: false, invincibilityTimer: 0, dashCooldown: 0 });
        store.getState().takeDamage();
    }));
    expect(result.content).toBe('Бац! −1 життя');
    await expect(page.getByTestId('comic-vfx')).toHaveCount(0);
    expect(result.duration).toBe('0.78s');
    // The visual deadline is 0.78s; removal can wait for a busy main thread.
    expect(result.endsHidden).toBe(true);
});

test('mobile callouts stay left of the runner centerline and coin feedback remains readable', async ({ page }) => {
    await openRunner(page);
    await startRun(page);
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
        await page.setViewportSize(viewport);
        const metrics = await page.evaluate(() => {
            const panel = document.createElement('div');
            panel.className = 'strip-callout-slot';
            panel.innerHTML = '<div class="strip-quip strip-paper">Турбо активовано!</div>';
            document.body.appendChild(panel);
            const coin = document.createElement('span');
            coin.className = 'strip-coin-count';
            coin.textContent = '1234';
            document.body.appendChild(coin);
            const feedback = document.createElement('span');
            feedback.className = 'strip-coin-feedback';
            feedback.textContent = '+120';
            coin.appendChild(feedback);
            const panelRect = panel.getBoundingClientRect();
            const result = {
                panelRight: panelRect.right,
                centerline: window.innerWidth / 2,
                panelWidth: panelRect.width,
                coinFont: Number.parseFloat(getComputedStyle(coin).fontSize),
                feedbackFont: Number.parseFloat(getComputedStyle(feedback).fontSize),
                top: panelRect.top,
            };
            panel.remove();
            coin.remove();
            return result;
        });
        expect(metrics.panelRight, `callout crosses centerline at ${viewport.width}px`).toBeLessThanOrEqual(metrics.centerline);
        expect(metrics.panelWidth).toBeLessThanOrEqual(viewport.width / 2 - 20);
        expect(metrics.coinFont).toBeGreaterThanOrEqual(11);
        expect(metrics.feedbackFont).toBeGreaterThanOrEqual(12);
        expect(metrics.top).toBeGreaterThanOrEqual(136);
    }
});

test('mobile callouts stay left of center and coin feedback remains readable', async ({ page }) => {
    await openRunner(page);
    await startRun(page);
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
        await page.setViewportSize(viewport);
        const metrics = await page.evaluate(() => {
            const panel = document.createElement('div');
            panel.className = 'strip-callout-slot';
            panel.innerHTML = '<div class="strip-quip strip-paper">Турбо активовано!</div>';
            document.body.appendChild(panel);
            const coin = document.createElement('span');
            coin.className = 'strip-coin-count';
            coin.textContent = '1234';
            document.body.appendChild(coin);
            const feedback = document.createElement('span');
            feedback.className = 'strip-coin-feedback';
            feedback.textContent = '+120';
            coin.appendChild(feedback);
            const rect = panel.getBoundingClientRect();
            const result = {
                panelRight: rect.right, centerline: window.innerWidth / 2, panelWidth: rect.width,
                coinFont: Number.parseFloat(getComputedStyle(coin).fontSize),
                feedbackFont: Number.parseFloat(getComputedStyle(feedback).fontSize),
                top: rect.top,
            };
            panel.remove(); coin.remove(); return result;
        });
        expect(metrics.panelRight).toBeLessThanOrEqual(metrics.centerline);
        expect(metrics.panelWidth).toBeLessThanOrEqual(viewport.width / 2 - 20);
        expect(metrics.coinFont).toBeGreaterThanOrEqual(11);
        expect(metrics.feedbackFont).toBeGreaterThanOrEqual(12);
        expect(metrics.top).toBeGreaterThanOrEqual(136);
    }
});

test('zen mode toggle has an accessible name matching its visible label', async ({ page }) => {
    await openRunner(page);
    const toggle = page.getByRole('button', { name: 'Без інтерфейсу' });
    await expect(toggle).toBeVisible();
    await expect(toggle).toContainText('Без інтерфейсу');
});


test('390px HUD keeps score multiplier and coin reward feedback separate', async ({ page }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openRunner(page);
    await startRun(page);

    await page.evaluate(() => {
        const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
        // Freeze the simulation, then use the real store action so React owns the feedback node.
        store.getState().setStatus('PAUSED' as GameState['status']);
        store.setState({
            combo: 190,
            genesCollected: 1234,
            lastCollectTime: 0,
            gameClock: 10,
            comboEventTimer: 0,
            perfectZoneTimer: 0,
        });
        store.getState().collectCoin(98); // 98 × 39 = 3822
    });

    // Pausing fades the whole HUD layer to visibility:hidden, so assert layout/animation
    // (not Playwright "visible"), and read everything in ONE synchronous evaluate: the
    // feedback node is removed 720 ms after the event, so separate polls race with it.
    const readFeedback = () => page.evaluate(() => {
        const box = (id: string) => document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect() ?? null;
        const feedback = document.querySelector('[data-testid="coin-feedback"]');
        const m = box('score-multiplier'), f = box('coin-feedback'), p = box('score-panel');
        return {
            text: feedback?.textContent ?? null,
            animationName: feedback ? getComputedStyle(feedback).animationName : null,
            multiplierText: document.querySelector('[data-testid="score-multiplier"]')?.textContent ?? null,
            multiplierBottom: m ? m.bottom : null,
            feedbackTop: f ? f.top : null,
            feedbackLeft: f ? f.left : null,
            feedbackRight: f ? f.right : null,
            panelLeft: p ? p.left : null,
            panelRight: p ? p.right : null,
        };
    });
    const collect = () => page.evaluate(() => {
        const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
        store.setState({ combo: 190, lastCollectTime: 0, gameClock: 10, comboEventTimer: 0 });
        store.getState().collectCoin(98);
    });

    await expect(page.getByTestId('coin-feedback')).toHaveText('+3822');
    const motion = await readFeedback();
    expect(motion.multiplierText).toBe('×39');
    expect(motion.animationName).toBe('strip-coin-inline-rise');
    expect(motion.multiplierBottom).not.toBeNull();
    expect(motion.feedbackTop).not.toBeNull();
    expect(motion.multiplierBottom!).toBeLessThanOrEqual(motion.feedbackTop! + 1);
    expect(motion.feedbackLeft!).toBeGreaterThanOrEqual(motion.panelLeft!);
    expect(motion.feedbackRight!).toBeLessThanOrEqual(motion.panelRight! + 1);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await collect();
    await expect(page.getByTestId('coin-feedback')).toHaveText(/^\+\d+$/);
    expect((await readFeedback()).animationName).toBe('none');
});


test('countdown stays below the mobile safe-area and system-banner region', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openRunner(page);
    await page.getByTestId('start-button').tap();
    const countdown = page.getByTestId('countdown');
    await expect(countdown).toBeVisible();
    const top = await countdown.evaluate(element => element.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(112);
});

test('390px HUD coin counter is never ellipsized, even while a reward chip is shown', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openRunner(page);
    await startRun(page);
    for (const genes of [128, 8123, 118123]) {
        const result = await page.evaluate((count) => {
            const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
            store.getState().setStatus('PAUSED' as GameState['status']);
            store.setState({ genesCollected: count, combo: 190, lastCollectTime: 0, gameClock: 10, comboEventTimer: 0 });
            store.getState().collectCoin(98);
            const number = document.querySelector('[data-testid="coin-count"] > span:not(.strip-coin-feedback)') as HTMLElement;
            return { scrollWidth: number.scrollWidth, clientWidth: number.clientWidth };
        }, genes);
        expect(result.scrollWidth, `genes=${genes}`).toBeLessThanOrEqual(result.clientWidth);
    }
});

test('390px HUD contains large reward feedback and keeps power-up timer widths stable', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openRunner(page);
    await startRun(page);

    await page.evaluate(() => {
        const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
        store.getState().setStatus('PAUSED' as GameState['status']);
        store.setState({
            combo: 190,
            lastCollectTime: 0,
            gameClock: 10,
            comboEventTimer: 0,
            shieldActive: true,
            shieldTimer: 5,
            magnetActive: true,
            magnetTimer: 5,
            speedBoostActive: true,
            speedBoostTimer: 5,
        });
        store.getState().collectCoin(987654);
    });

    const feedback = page.getByTestId('coin-feedback');
    await expect(feedback).toHaveText('+38518506');
    const layout = await page.evaluate(() => {
        const feedback = document.querySelector('[data-testid="coin-feedback"]') as HTMLElement | null;
        const panel = document.querySelector('[data-testid="score-panel"]') as HTMLElement | null;
        if (!feedback || !panel) throw new Error('HUD reward or score panel is missing');
        return {
            fits: feedback.scrollWidth <= feedback.clientWidth,
            feedbackRight: feedback.getBoundingClientRect().right,
            panelRight: panel.getBoundingClientRect().right,
        };
    });
    expect(layout.fits).toBe(true);
    expect(layout.feedbackRight).toBeLessThanOrEqual(layout.panelRight + 1);

    const timers = [
        page.getByTestId('powerup-shield'),
        page.getByTestId('powerup-magnet'),
        page.getByTestId('powerup-speed'),
    ];
    // offsetWidth measures the fixed layout width, excluding the entrance scale transform.
    const widthsAtFive = await Promise.all(timers.map(locator => locator.evaluate(element => (element as HTMLElement).offsetWidth)));
    await page.evaluate(() => {
        const store = (window as unknown as QAWindow).__TOLOVERUNNER_STORE__;
        store.setState({ shieldTimer: 1, magnetTimer: 1, speedBoostTimer: 1 });
    });
    await expect(timers[0]).toHaveAttribute('aria-label', 'Щит: 1 с');
    await expect(timers[1]).toHaveAttribute('aria-label', 'Магніт: 1 с');
    await expect(timers[2]).toHaveAttribute('aria-label', 'Прискорення: 1 с');
    const widthsAtOne = await Promise.all(timers.map(locator => locator.evaluate(element => (element as HTMLElement).offsetWidth)));
    for (let index = 0; index < widthsAtFive.length; index++) {
        expect(widthsAtOne[index]).toBeCloseTo(widthsAtFive[index]!, 1);
    }
});

test('start card respects the top safe-area inset', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openRunner(page);
    await page.getByTestId('start-button').tap();
    const countdown = page.getByTestId('countdown');
    await expect(countdown).toBeVisible();
    const top = await countdown.evaluate(element => {
        const card = element.closest<HTMLElement>('.runner-start-card');
        if (!card) throw new Error('Start card wrapper missing');
        card.style.setProperty('--runner-safe-top', '56px');
        return card.getBoundingClientRect().top;
    });
    expect(top).toBeGreaterThanOrEqual(184);
});
