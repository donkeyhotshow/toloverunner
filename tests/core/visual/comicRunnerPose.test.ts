import { describe, expect, it } from 'vitest';
import { comicRunnerPose } from '../../../components/player/comicRunnerPose';

describe('comic runner animation poses', () => {
    it('recoils and squashes on impact, then returns to its normal silhouette', () => {
        expect(comicRunnerPose('hit', 0.08).z).toBeGreaterThan(0);
        expect(comicRunnerPose('hit', 0.08).yScale).toBeLessThan(1);
        expect(comicRunnerPose('hit', 0.5).yScale).toBe(1);
        expect(comicRunnerPose('hit', 0.5).z).toBeCloseTo(0);
    });
    it('holds a flattened pose on defeat and lifts and advances on victory', () => {
        expect(comicRunnerPose('wipeout', 0.75).yScale).toBeLessThan(0.5);
        expect(comicRunnerPose('finish', 0.36).lift).toBeCloseTo(0.72);
        expect(comicRunnerPose('finish', 0.75).lift).toBeCloseTo(0);
        expect(comicRunnerPose('finish', 0.75).z).toBeCloseTo(-1.2);
    });
});
