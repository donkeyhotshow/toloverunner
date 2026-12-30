import { expect, test } from '@playwright/test';
import { gameCanvas, openRunner, startRun } from './support';

test.use({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
});

const EXPECTED_BIOMES = [
  'FALLOPIAN_TUBE',
  'BIO_JUNGLE',
  'VEIN_TUNNEL',
  'EGG_ZONE',
  'SPERM_DUCT',
  'OVARY_CORRIDOR',
  'FALLOPIAN_EXPRESS',
  'IMMUNE_SYSTEM',
] as const;

test('captures all eight live biome render states', async ({ page }, info) => {
  await openRunner(page);
  await startRun(page);
  await expect(gameCanvas(page)).toBeVisible();

  const initial = await page.evaluate(() => {
    const store = (window as any).__TOLOVERUNNER_STORE__;
    const state = store.getState();
    // The player controller calls startGameplay() once the runner pose is ready, which resets
    // status, distance and speed. Stub it so the COUNTDOWN freeze (and the distance jumps below)
    // are not undone mid-test; this was the cause of the 8 s biome-change timeout.
    store.setState({ status: 'COUNTDOWN', speed: 30, startGameplay: () => undefined });
    return state.biome as string;
  });

  const captured = new Set<string>();
  let current = initial;
  let distance = 0;

  for (let step = 0; step < EXPECTED_BIOMES.length; step += 1) {
    captured.add(current);
    await info.attach(`biome-${current.toLowerCase()}`, {
      body: await gameCanvas(page).screenshot({ animations: 'disabled' }),
      contentType: 'image/png',
    });

    if (step === EXPECTED_BIOMES.length - 1) break;

    const previous = current;
    distance += 500;
    await page.evaluate((nextDistance) => {
      const store = (window as any).__TOLOVERUNNER_STORE__;
      store.setState({ distance: nextDistance, speed: 50000 });
    }, distance);

    await page.waitForFunction(
      (previousBiome) => (window as any).__TOLOVERUNNER_STORE__.getState().biome !== previousBiome,
      previous,
      { timeout: 8000 },
    );

    current = await page.evaluate(() => {
      const store = (window as any).__TOLOVERUNNER_STORE__;
      store.setState({ speed: 30 });
      return store.getState().biome as string;
    });
    await page.waitForTimeout(150);
  }

  expect([...captured].sort()).toEqual([...EXPECTED_BIOMES].sort());
});
