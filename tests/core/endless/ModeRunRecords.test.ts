import { describe, expect, it } from 'vitest';
import { EMPTY_MODE_RUN_RECORDS, updateModeRunRecord } from '../../../core/endless/ModeRunRecords';

describe('mode-separated run records', () => {
    it('keeps classic and endless records independent', () => {
        const classic = updateModeRunRecord(EMPTY_MODE_RUN_RECORDS, 'CLASSIC_3KM', { score: 1200, distance: 3000, won: true });
        const both = updateModeRunRecord(classic, 'ENDLESS', { score: 2400, distance: 8400, won: false });
        expect(both.CLASSIC_3KM).toEqual({ runs: 1, wins: 1, bestScore: 1200, bestDistance: 3000 });
        expect(both.ENDLESS).toEqual({ runs: 1, wins: 0, bestScore: 2400, bestDistance: 8400 });
    });

    it('normalizes invalid results', () => {
        const result = updateModeRunRecord(EMPTY_MODE_RUN_RECORDS, 'ENDLESS', { score: Number.NaN, distance: -10, won: false });
        expect(result.ENDLESS.bestScore).toBe(0);
        expect(result.ENDLESS.bestDistance).toBe(0);
    });
});
