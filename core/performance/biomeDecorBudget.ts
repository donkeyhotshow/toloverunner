import { QualityLevel } from '../../infrastructure/performance/PerformanceManager';

export interface BiomeDecorBudget {
    maxInstances: number;
    drawDistance: number;
}

/**
 * Bound ambient biome decoration by the active renderer quality.
 * The InstancedMesh capacity remains fixed; only populated instances and
 * distance sampling are reduced, avoiding allocation churn during gameplay.
 */
export function getBiomeDecorBudget(quality: QualityLevel): BiomeDecorBudget {
    switch (quality) {
        case QualityLevel.LOW:
            return { maxInstances: 75, drawDistance: 90 };
        case QualityLevel.MEDIUM:
            return { maxInstances: 165, drawDistance: 130 };
        case QualityLevel.HIGH:
            return { maxInstances: 240, drawDistance: 160 };
        case QualityLevel.ULTRA:
            return { maxInstances: 300, drawDistance: 180 };
        default:
            return { maxInstances: 165, drawDistance: 130 };
    }
}
