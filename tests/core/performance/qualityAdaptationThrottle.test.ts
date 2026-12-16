import { describe, expect, it } from 'vitest';
import { shouldRunQualityAdaptation } from '../../../core/performance/qualityAdaptationThrottle';

describe('shouldRunQualityAdaptation', () => {
    it('waits for the full independent adaptation interval', () => {
        expect(shouldRunQualityAdaptation(1499, 1000)).toBe(false);
        expect(shouldRunQualityAdaptation(1500, 1000)).toBe(true);
    });

    it('does not adapt early merely because the FPS history is full', () => {
        expect(shouldRunQualityAdaptation(1119, 1000)).toBe(false);
        expect(shouldRunQualityAdaptation(1500, 1000)).toBe(true);
    });

    it('rejects invalid timestamps and intervals', () => {
        expect(shouldRunQualityAdaptation(Number.NaN, 1000)).toBe(false);
        expect(shouldRunQualityAdaptation(1500, Number.POSITIVE_INFINITY)).toBe(false);
        expect(shouldRunQualityAdaptation(1500, 1000, 0)).toBe(false);
    });
});
