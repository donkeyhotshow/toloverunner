import { test, expect } from '@playwright/test';
import { openRunner, startRun, state } from './support';

test('starts real simulation and generates track in front of the player', async ({ page }) => {
  await openRunner(page);
  await startRun(page);

  await expect.poll(
    () => page.evaluate(() => performance.getEntriesByName('tolove:obstacles-spawned').length),
    { timeout: 15000, message: 'The initial procedural chunk should be generated after gameplay starts' }
  ).toBeGreaterThan(0);

  // gameClock advances inside WorldLevelManager's registered worldUpdate callback.
  // Checking it separately distinguishes a missing/stalled loop from a distance-sync issue.
  try {
    await expect.poll(async () => (await state(page)).clock, {
      timeout: 10000,
      message: 'The worldUpdate callback should advance the fixed-timestep game clock',
    }).toBeGreaterThan(0);

    await expect.poll(async () => (await state(page)).distance, {
      timeout: 10000,
      message: 'Distance should be synchronized from accumulated world movement',
    }).toBeGreaterThan(0);
  } catch (error) {
    const diagnostics = await page.evaluate(() => {
      const store = (window as any).__TOLOVERUNNER_STORE__;
      const current = store?.getState?.();
      const entries = (name: string) => performance.getEntriesByName(name).length;
      return {
        status: current?.status ?? null,
        distance: current?.distance ?? null,
        gameClock: current?.gameClock ?? null,
        timePlayed: current?.timePlayed ?? null,
        sessionStartTime: current?.sessionStartTime ?? null,
        worldLoopReadyMarks: entries('tolove:world-loop-ready'),
        obstacleSpawnMarks: entries('tolove:obstacles-spawned'),
        visibility: document.visibilityState,
      };
    });
    throw new Error(`Gameplay loop diagnostics: ${JSON.stringify(diagnostics)}\n${String(error)}`);
  }
});
