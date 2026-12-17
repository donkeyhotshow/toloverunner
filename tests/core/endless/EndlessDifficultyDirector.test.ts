import { describe, expect, it } from 'vitest';
import { calculateEndlessDifficulty, calculatePatternDifficultyWeights } from '../../../core/endless/EndlessDifficultyDirector';

describe('EndlessDifficultyDirector', () => {
    it('continues progressing beyond the classic finish distance', () => {
        expect(calculateEndlessDifficulty(12000).intensity).toBeGreaterThan(calculateEndlessDifficulty(3000).intensity);
        expect(calculateEndlessDifficulty(50000).intensity).toBeGreaterThan(calculateEndlessDifficulty(12000).intensity);
    });

    it('softens the curve after repeated hits and rewards clean play', () => {
        const baseline = calculateEndlessDifficulty(8000, { obstaclesResolved: 20, hitsTaken: 0, perfectActions: 0 });
        const clean = calculateEndlessDifficulty(8000, { obstaclesResolved: 20, hitsTaken: 0, perfectActions: 18 });
        const struggling = calculateEndlessDifficulty(8000, { obstaclesResolved: 20, hitsTaken: 12, perfectActions: 0 });
        expect(clean.intensity).toBeGreaterThan(baseline.intensity);
        expect(struggling.intensity).toBeLessThan(baseline.intensity);
    });

    it('ramps challenge earlier and keeps obstacle waves within the revised reaction window', () => {
        expect(calculateEndlessDifficulty(1000).intensity).toBeGreaterThan(0.15);
        const early = calculateEndlessDifficulty(1000);
        const late = calculateEndlessDifficulty(12000);
        expect(late.intensity).toBeGreaterThan(early.intensity);
        expect(early.minimumWaveGap).toBeLessThanOrEqual(44);
        expect(early.minimumWaveGap).toBeGreaterThanOrEqual(38);
    });

    it('keeps expert patterns out of the authored tutorial opening', () => {
        const opening = calculatePatternDifficultyWeights(0, calculateEndlessDifficulty(0).intensity);
        expect(opening.hard + opening.insane).toBeLessThan(0.01);
        expect(opening.easy).toBeGreaterThan(0.99);
    });

    it('shifts pattern selection toward harder families as distance increases', () => {
        const early = calculatePatternDifficultyWeights(1000, calculateEndlessDifficulty(1000).intensity);
        const mid = calculatePatternDifficultyWeights(3000, calculateEndlessDifficulty(3000).intensity);
        const total = Object.values(mid).reduce((sum, weight) => sum + weight, 0);
        expect(early.hard + early.insane).toBeGreaterThan(0.3);
        expect(mid.hard + mid.insane).toBeGreaterThan(0.45);
        expect(mid.hard + mid.insane).toBeGreaterThan(early.hard + early.insane);
        expect(early.easy).toBeLessThan(0.75);
        expect(mid.easy).toBeLessThan(0.5);
        expect(total).toBeCloseTo(1, 10);
    });

    it('keeps density and wave spacing within playable bounds', () => {
        const state = calculateEndlessDifficulty(Number.MAX_SAFE_INTEGER, { obstaclesResolved: 1, hitsTaken: 0, perfectActions: 1 });
        expect(state.obstacleDensity).toBeLessThanOrEqual(0.78);
        expect(state.minimumWaveGap).toBeGreaterThanOrEqual(34);
        expect(state.minimumWaveGap).toBeLessThanOrEqual(48);
    });
});
