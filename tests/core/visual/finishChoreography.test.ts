import { describe, expect, it } from 'vitest';
import { EGG_MOUTH_Y, EGG_MOUTH_Z, finishChoreography } from '../../../components/World/finishChoreography';

const start = { eggZ: -89, eggY: 4.1, runnerX: -2, runnerY: 0.2 };

describe('finish shot', () => {
    it('starts from the actual lane and landmark without teleporting', () => {
        expect(finishChoreography(0, start)).toMatchObject({ ...start, runnerZ: 0, runnerScale: 1, entered: false });
    });
    it('centres the runner, approaches the egg, crosses the mouth and fades inside', () => {
        const approach = finishChoreography(.55, start);
        expect(approach.eggZ).toBeGreaterThan(start.eggZ);
        expect(approach.runnerZ).toBeLessThan(0);
        const end = finishChoreography(1, start);
        expect(end.runnerX).toBe(0);
        expect(end.runnerY).toBeCloseTo(end.eggY + EGG_MOUTH_Y);
        expect(end.runnerZ).toBeLessThan(end.eggZ + EGG_MOUTH_Z);
        expect(end.entered).toBe(true);
        expect(end.runnerScale).toBe(0);
    });
});
