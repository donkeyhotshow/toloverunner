import { expect, test } from '@playwright/test';
import type { InstancedMesh, Scene } from 'three';
import { openRunner, startRun, state } from './support';

const KINDS = ['jump', 'slide', 'dodge', 'weak'] as const;

const inspect = (page: import('@playwright/test').Page) => page.evaluate(kinds => {
    const scene = (window as Window & { __TOLOVERUNNER_SCENE__?: Scene }).__TOLOVERUNNER_SCENE__;
    return kinds.map(kind => {
        const body = scene?.getObjectByName(`ComicVirus-${kind}`) as InstancedMesh | undefined;
        const ink = scene?.getObjectByName(`ComicVirusInk-${kind}`) as InstancedMesh | undefined;
        const rim = scene?.getObjectByName(`ComicVirusRim-${kind}`) as InstancedMesh | undefined;
        return {
            kind,
            exists: Boolean(body && ink),
            bodies: body?.count ?? 0,
            followsCount: !body?.count || ink?.count === body.count,
            hasSecondaryRim: Boolean(rim),
            depthWrite: (ink?.material as { depthWrite?: boolean } | undefined)?.depthWrite,
        };
    });
}, KINDS);

test('every hazard uses one lightweight dark outline without a secondary rim', async ({ page }) => {
    await openRunner(page);
    await startRun(page);
    await expect.poll(async () => (await state(page)).distance, { timeout: 90000 }).toBeGreaterThan(40);
    // Wait until at least one hazard is on screen so the count-following check is meaningful.
    await expect.poll(async () => (await inspect(page)).some(item => item.bodies > 0), { timeout: 60000 }).toBe(true);
    for (const item of await inspect(page)) {
        expect(item.exists, `${item.kind} body and ink mesh`).toBe(true);
        expect(item.followsCount, `${item.kind} ink count follows hazard count`).toBe(true);
        expect(item.hasSecondaryRim, `${item.kind} should not create a second bright rim`).toBe(false);
        expect(item.depthWrite, `${item.kind} ink shell must not write depth`).toBe(false);
    }
});
