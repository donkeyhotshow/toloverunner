import { describe, expect, it } from 'vitest';
import { GameMode } from '../../../types';
import { shouldFinishRunAtDistance } from '../../../core/endless/RunModeRules';

describe('run mode finish rules', () => {
    it('finishes classic mode at the configured distance', () => {
        expect(shouldFinishRunAtDistance(GameMode.CLASSIC_3KM, 3000, 3000)).toBe(true);
    });
    it('never finishes endless mode because of distance', () => {
        expect(shouldFinishRunAtDistance(GameMode.ENDLESS, 300000, 3000)).toBe(false);
    });
    it('rejects invalid distances', () => {
        expect(shouldFinishRunAtDistance(GameMode.CLASSIC_3KM, Number.NaN, 3000)).toBe(false);
    });
});
