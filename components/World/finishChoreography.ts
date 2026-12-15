export const FINISH_DIVE_DURATION = 1.85;
export const FINISH_DURATION = FINISH_DIVE_DURATION + 0.28;
export const EGG_MOUTH_Y = -0.82;
export const EGG_MOUTH_Z = 1.64;
export const EGG_FINAL_Z = -14.5;
export const EGG_FINAL_Y = 3.55;

const smooth = (t: number) => {
    const x = Math.min(1, Math.max(0, t));
    return x * x * (3 - 2 * x);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function finishChoreography(progress: number, start: { eggZ: number; eggY: number; runnerX: number; runnerY: number }) {
    const approach = smooth(progress / 0.6);
    const dive = smooth((progress - 0.42) / 0.48);
    const reach = smooth(progress / 0.78);
    const eggZ = lerp(start.eggZ, EGG_FINAL_Z, approach);
    const eggY = lerp(start.eggY, EGG_FINAL_Y, approach);
    const runnerZ = lerp(0, eggZ + EGG_MOUTH_Z - 0.83, dive);
    const entered = runnerZ <= eggZ + EGG_MOUTH_Z;
    return {
        eggZ,
        eggY,
        eggWobble: Math.sin((progress - 0.79) * 34) * (1 - smooth((progress - 0.79) / 0.21)) * (entered ? 0.075 : 0),
        runnerX: lerp(start.runnerX, 0, reach),
        runnerY: lerp(start.runnerY, eggY + EGG_MOUTH_Y, dive) + Math.sin(dive * Math.PI) * 0.8,
        // Cross the mouth plane at the end of the dive, then disappear inside the shell.
        runnerZ,
        runnerPitch: Math.sin(dive * Math.PI * 2) * 0.26,
        runnerScale: 1 - smooth((progress - 0.81) / 0.14),
        lensBlend: smooth(progress / 0.64),
        entered,
    };
}
