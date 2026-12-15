import { describe, expect, it } from 'vitest';
import { runnerOpeningPose, RUNNER_OPENING } from '../../../components/player/runnerOpening';
import { createComicPickup, type ComicPickup } from '../../../components/World/comicPickups';

describe('runner opening', () => {
    it('shows the face, turns only after the hold, then releases play', () => {
        expect(runnerOpeningPose(0)).toEqual({yaw: Math.PI, ready: false});
        expect(runnerOpeningPose(RUNNER_OPENING.faceSeconds - .04).yaw).toBe(Math.PI);
        const half = RUNNER_OPENING.faceSeconds + .5 * RUNNER_OPENING.turnSeconds;
        expect(runnerOpeningPose(half).yaw).toBeCloseTo(Math.PI / 2);
        expect(runnerOpeningPose(half).ready).toBe(false);
        expect(runnerOpeningPose(1.44)).toEqual({yaw: 0, ready: false});
        expect(runnerOpeningPose(2)).toEqual({yaw: 0, ready: true});
    });

    it('preserves the face reveal but skips the swing with reduced motion', () => {
        expect(runnerOpeningPose(.6, true)).toEqual({yaw: Math.PI, ready: false});
        expect(runnerOpeningPose(.9, true)).toEqual({yaw: 0, ready: true});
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
