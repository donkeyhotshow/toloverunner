/** The four main-course profiles share actual dimensions between generation, rendering and collision. */
export const RUNNER_HAZARDS = {
    jump: { halfDepth: 0.45, width: 1.34, height: 0.92 },
    slide: { halfDepth: 0.54, width: 1.72, height: 0.78, clearance: 0.84 },
    dodge: { halfDepth: 0.43, width: 1.54, height: 3.60 },
    weak: { halfDepth: 0.39, width: 1.10, height: 0.59 },
} as const;

export const SLIDING_RUNNER_HEIGHT = 0.55;
