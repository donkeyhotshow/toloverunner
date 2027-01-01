import { describe, expect, it } from 'vitest';
import { runnerOpeningPose, RUNNER_CHASE, RUNNER_OPENING } from '../../../components/player/runnerOpening';
import { createComicPickup, type ComicPickup } from '../../../components/World/comicPickups';

describe('runner opening', () => {
    it('shows the face, turns only after the hold, then releases play', () => {
        expect(runnerOpeningPose(0)).toMatchObject({yaw: Math.PI, ready: false, cameraZ: 5.15, fov: 48});
        expect(runnerOpeningPose(RUNNER_OPENING.faceSeconds - .04).yaw).toBe(Math.PI);
        const half = RUNNER_OPENING.faceSeconds + .5 * RUNNER_OPENING.turnSeconds;
        expect(runnerOpeningPose(half).yaw).toBeCloseTo(Math.PI / 2);
        expect(runnerOpeningPose(half).ready).toBe(false);
        expect(runnerOpeningPose(half).cameraZ).toBeGreaterThan(5);
        expect(runnerOpeningPose(half).cameraZ).toBeLessThan(RUNNER_CHASE.z);
        expect(runnerOpeningPose(1.59)).toMatchObject({yaw: 0, ready: false});
        expect(runnerOpeningPose(2)).toMatchObject({
            yaw: 0, ready: true, cameraX: 0, cameraY: RUNNER_CHASE.y, cameraZ: RUNNER_CHASE.z,
            fov: RUNNER_CHASE.fov, targetY: RUNNER_CHASE.targetY, targetZ: RUNNER_CHASE.z - RUNNER_CHASE.aimDepth,
        });
    });

    it('preserves the face reveal but skips the swing with reduced motion', () => {
        expect(runnerOpeningPose(.6, true)).toMatchObject({yaw: Math.PI, ready: false});
        expect(runnerOpeningPose(.9, true)).toMatchObject({yaw: 0, ready: true});
    });
});

describe('instanced comic pickups', () => {
    it.each<ComicPickup>(['coin', 'shield', 'boost', 'magnet'])('builds a small colored %s without invalid vertices', (kind) => {
        const model = createComicPickup(kind);
        const vertices = model.getAttribute('position');
        expect(model.getAttribute('color').count).toBe(vertices.count);
        expect(model.getAttribute('normal').count).toBe(vertices.count);
        expect(vertices.count).toBeLessThan(6000);
        expect(Array.from(vertices.array).every(Number.isFinite)).toBe(true);
        expect(model.boundingBox!.max.z - model.boundingBox!.min.z).toBeGreaterThan(.08);
        model.dispose();
    });
});
