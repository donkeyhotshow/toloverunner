export interface EndlessPerformanceSample {
    obstaclesPassed: number;
    hitsTaken: number;
    perfectActions: number;
}

export interface EndlessDifficultyState {
    /** 0..1.15: rises with distance and player performance. */
    intensity: number;
    /** 0..3 maps to EASY, MEDIUM, HARD, INSANE pattern families. */
    tier: 0 | 1 | 2 | 3;
    obstacleDensity: number;
    minimumWaveGap: number;
    recoveryFactor: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function calculateEndlessDifficulty(
    distance: number,
    performance?: EndlessPerformanceSample,
): EndlessDifficultyState {
    const safeDistance = Number.isFinite(distance) ? Math.max(0, distance) : 0;
    const distanceIntensity = 1 - Math.exp(-safeDistance / 9000);
    const passed = Math.max(0, performance?.obstaclesPassed ?? 0);
    const hitRate = passed > 0 ? clamp((performance?.hitsTaken ?? 0) / passed, 0, 1) : 0;
    const perfectRate = passed > 0 ? clamp((performance?.perfectActions ?? 0) / passed, 0, 1) : 0;
    const skillAdjustment = clamp(perfectRate * 0.16 - hitRate * 0.22, -0.12, 0.14);
    const intensity = clamp(distanceIntensity + skillAdjustment * Math.min(1, safeDistance / 1200), 0, 1.08);
    const tier: EndlessDifficultyState['tier'] =
        intensity < 0.20 ? 0 : intensity < 0.48 ? 1 : intensity < 0.78 ? 2 : 3;
    const obstacleDensity = clamp(0.22 + intensity * 0.52, 0.22, 0.78);
    const minimumWaveGap = clamp(48 - intensity * 13, 34, 48);
    const recoveryFactor = clamp(0.22 - intensity * 0.08, 0.10, 0.22);
    return { intensity, tier, obstacleDensity, minimumWaveGap, recoveryFactor };
}
