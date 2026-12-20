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
            exists: Boolean(body && ink && rim),
            bodies: body?.count ?? 0,
            followsCount: !body?.count || (rim?.count === body.count && ink?.count === body.count),
            behindInk: Boolean(rim && ink && rim.renderOrder < ink.renderOrder),
            depthWrite: (rim?.material as { depthWrite?: boolean } | undefined)?.depthWrite,
        };
    });
}, KINDS);

test('every hazard carries a bright sticker rim behind its dark ink outline', async ({ page }) => {
    await openRunner(page);
    await startRun(page);
    await expect.poll(async () => (await state(page)).distance, { timeout: 90000 }).toBeGreaterThan(40);
    // Wait until at least one hazard is on screen so the count-following check is meaningful.
    await expect.poll(async () => (await inspect(page)).some(item => item.bodies > 0), { timeout: 60000 }).toBe(true);
    for (const item of await inspect(page)) {
        expect(item.exists, `${item.kind} rim mesh`).toBe(true);
        expect(item.followsCount, `${item.kind} rim count follows hazard count`).toBe(true);
        expect(item.behindInk, `${item.kind} rim drawn before ink`).toBe(true);
        expect(item.depthWrite, `${item.kind} rim must not write depth`).toBe(false);
    }
});
