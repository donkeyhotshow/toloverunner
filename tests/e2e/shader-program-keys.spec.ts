import { expect, test } from '@playwright/test';
import type { GameState } from '../../store/storeTypes';
import { openRunner, startRun, state } from './support';

type GLProgram = { cacheKey: string; diagnostics?: { runnable?: boolean } };
type QAWindow = Window & { __TOLOVERUNNER_STORE__: { getState: () => GameState }; __TOLOVERUNNER_GL__?: { info: { programs: GLProgram[] | null } } };

// Real WebGL check: the shield dome must compile into its OWN program (cache key not shared with
// other MeshBasicMaterials) while still carrying the CurvedWorld suffix (no key overwrite).
test('shield fresnel compiles to a separate program that keeps the CurvedWorld key suffix', async ({ page }) => {
    await openRunner(page);
    await startRun(page);
    await expect.poll(async () => (await state(page)).clock, { timeout: 30000 }).toBeGreaterThan(1);
    await page.evaluate(() => (window as unknown as QAWindow).__TOLOVERUNNER_STORE__.getState().activateShield());
    await page.waitForTimeout(1500);

    const keys = await page.evaluate(() => {
        const programs = (window as unknown as QAWindow).__TOLOVERUNNER_GL__?.info.programs ?? [];
        return programs.map((p) => ({ key: p.cacheKey, ok: p.diagnostics?.runnable !== false }));
    });
    expect(keys.length).toBeGreaterThan(0);
    const shield = keys.filter((k) => k.key.includes('shield-fresnel-v1'));
    expect(shield.length).toBeGreaterThanOrEqual(1);
    expect(shield.every((k) => k.key.includes('curved-world-v1'))).toBe(true);
    // every compiled program is unique by key and linked successfully
    expect(new Set(keys.map((k) => k.key)).size).toBe(keys.length);
    expect(keys.every((k) => k.ok)).toBe(true);
    // no other program may share the shield variant
    expect(keys.filter((k) => !k.key.includes('shield-fresnel-v1')).length).toBe(keys.length - shield.length);
});
