/** Shared world-space extents: keep the inked silhouette and gameplay in agreement. */
export const RUNNER_HAZARDS = {
    jump: { halfDepth: 0.45, width: 1.3, height: 1 },
    slide: { halfDepth: 0.45, width: 1.55, height: 0.62, clearance: 0.84 },
    dodge: { halfDepth: 0.36, width: 1.4, height: 3.15 },
} as const;

export const SLIDING_RUNNER_HEIGHT = 0.55;
