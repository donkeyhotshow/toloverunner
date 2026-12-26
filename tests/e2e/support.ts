import { expect, Page } from '@playwright/test';

export async function openRunner(page: Page, path = '/') {
  await page.addInitScript(() => { (window as any).__VQA_EXPOSE_STORE__ = '1'; });
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('start-button')).toBeVisible({ timeout: 30000 });
}

export async function startRun(page: Page) {
  await page.getByTestId('start-button').click();
  await expect(page.getByTestId('hud')).toHaveAttribute('data-status', 'PLAYING', { timeout: 45000 });
  await expect(gameCanvas(page)).toBeVisible();
}

export function gameCanvas(page: Page) {
  return page.getByTestId('game-canvas');
}

export async function state(page: Page) {
  return page.evaluate(() => {
    const s = (window as any).__TOLOVERUNNER_STORE__.getState();
    return { status: s.status, score: s.score, distance: s.distance, lane: s.localPlayerState.lane,
      height: s.localPlayerState.position[1], jumping: s.localPlayerState.isJumping, grounded: s.localPlayerState.isGrounded, sliding: s.localPlayerState.isSliding,
      lives: s.lives, maxLives: s.maxLives, seed: s.seed, clock: s.gameClock };
  });
}
