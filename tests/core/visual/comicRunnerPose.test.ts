import { describe, expect, it } from 'vitest';
import { comicRunnerPose } from '../../../components/player/comicRunnerPose';

describe('comic runner animation poses', () => {
    it('recoils and squashes on impact, then returns to its normal silhouette', () => {
        expect(comicRunnerPose('hit', 0.08).z).toBeGreaterThan(0);
        expect(comicRunnerPose('hit', 0.08).yScale).toBeLessThan(1);
        expect(comicRunnerPose('hit', 0.5).yScale).toBe(1);
        expect(comicRunnerPose('hit', 0.5).z).toBeCloseTo(0);
    });
    it('holds a flattened pose on defeat', () => {
        expect(comicRunnerPose('wipeout', 0.75).yScale).toBeLessThan(0.5);
    });
});
