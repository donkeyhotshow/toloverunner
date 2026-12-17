export interface EndlessPerformanceSample {
    /** Number of resolved obstacle attempts, including collisions. */
    obstaclesResolved: number;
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
    const distanceIntensity = 1 - Math.exp(-safeDistance / 4200);
    const passed = Math.max(0, performance?.obstaclesResolved ?? 0);
    const hitRate = passed > 0 ? clamp((performance?.hitsTaken ?? 0) / passed, 0, 1) : 0;
    const perfectRate = passed > 0 ? clamp((performance?.perfectActions ?? 0) / passed, 0, 1) : 0;
    const skillAdjustment = clamp(perfectRate * 0.16 - hitRate * 0.22, -0.12, 0.14);
    const intensity = clamp(distanceIntensity + skillAdjustment * Math.min(1, safeDistance / 1200), 0, 1.08);
    const tier: EndlessDifficultyState['tier'] =
        intensity < 0.20 ? 0 : intensity < 0.48 ? 1 : intensity < 0.78 ? 2 : 3;
    const obstacleDensity = clamp(0.22 + intensity * 0.52, 0.22, 0.78);
    const minimumWaveGap = clamp(44 - intensity * 6, 38, 44);
    const recoveryFactor = clamp(0.22 - intensity * 0.08, 0.10, 0.22);
    return { intensity, tier, obstacleDensity, minimumWaveGap, recoveryFactor };
}


export interface PatternDifficultyProbabilities {
    easy: number;
    med: number;
    hard: number;
    insane: number;
}

/** Smoothly shifts authored pattern selection from tutorial-safe to expert pressure. */
export function calculatePatternDifficultyWeights(
    distance: number,
    intensity: number,
    eventPressure = 0,
): PatternDifficultyProbabilities {
    const safeDistance = Number.isFinite(distance) ? Math.max(0, distance) : 0;
    const t = clamp(Number.isFinite(intensity) ? intensity : 0, 0, 1);
    const ease = t * t * (3 - 2 * t);
    // IntroCourse teaches the required actions through 374m. Begin the
    // stronger pattern mix after that authored lesson, reaching full pressure
    // over the next 500m instead of injecting expert patterns into the opening.
    const rampProgress = clamp((safeDistance - 374) / 500, 0, 1);
    const challengeRamp = rampProgress * rampProgress * (3 - 2 * rampProgress);
    const pressure = clamp(Number.isFinite(eventPressure) ? eventPressure : 0, 0, 0.25) * challengeRamp;

    const hardBase = challengeRamp * Math.min(0.58, 0.18 + 0.52 * ease + pressure * 0.55);
    const insaneBase = challengeRamp * (0.12 + 0.18 * ease);
    const easyBase = 1 - challengeRamp * (0.36 + 0.40 * ease + pressure * 0.65);
    const medBase = Math.max(0, 1 - easyBase - hardBase - insaneBase);

    // Alternate intense and recovery stretches without changing total probability.
    const wave = Math.sin((2 * Math.PI * safeDistance) / 540) * 0.22 * ease;
    const easy = Math.max(0.001, easyBase + wave);
    const med = Math.max(0.001, medBase - wave * 0.25);
    const hard = Math.max(0.001, hardBase - wave * 0.55);
    const insane = Math.max(0.001, insaneBase - wave * 0.2);
    const total = easy + med + hard + insane;

    return {
        easy: easy / total,
        med: med / total,
        hard: hard / total,
        insane: insane / total,
    };
}
