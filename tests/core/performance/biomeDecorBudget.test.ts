import { describe, expect, it } from 'vitest';
import { QualityLevel } from '../../../infrastructure/performance/PerformanceManager';
import { getBiomeDecorBudget } from '../../../core/performance/biomeDecorBudget';

describe('biome decoration quality budget', () => {
    it('reduces instance and draw-distance budgets on constrained devices', () => {
        const low = getBiomeDecorBudget(QualityLevel.LOW);
        const medium = getBiomeDecorBudget(QualityLevel.MEDIUM);
        const high = getBiomeDecorBudget(QualityLevel.HIGH);
        const ultra = getBiomeDecorBudget(QualityLevel.ULTRA);

        expect(low.maxInstances).toBeLessThan(medium.maxInstances);
        expect(medium.maxInstances).toBeLessThan(high.maxInstances);
        expect(high.maxInstances).toBeLessThan(ultra.maxInstances);
        expect(low.drawDistance).toBeLessThan(medium.drawDistance);
        expect(medium.drawDistance).toBeLessThan(high.drawDistance);
        expect(high.drawDistance).toBeLessThan(ultra.drawDistance);
        expect(ultra.maxInstances).toBe(300);
    });

    it('returns a safe medium budget for an unknown quality value', () => {
        expect(getBiomeDecorBudget(99 as QualityLevel)).toEqual({
            maxInstances: 165,
            drawDistance: 130,
        });
    });
});
