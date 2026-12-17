import { blend, easeInOut } from '../../utils/visualTime';

/** Fade the ground shadow with the runner as the swallow completes. */
export function finishShadowOpacity(baseOpacity: number, runnerScale: number): number {
    const t = Math.max(0, Math.min(1, (runnerScale - .025) / .55));
    const eased = t * t * (3 - 2 * t);
    return Math.max(0, Number.isFinite(baseOpacity) ? baseOpacity : 0) * eased;
}

export const FINISH_DIVE_DURATION = 2.38;
export const FINISH_REACTION_SECONDS = 1.72;
export const FINISH_DURATION = FINISH_DIVE_DURATION + FINISH_REACTION_SECONDS;

// Capped externally by the director. Start from the dive's final wobble
// instead of snapping to a neutral pose once the runner is swallowed.
export function eggAfterSwallow(elapsed: number, start: FinishStart) {
    const t = Math.min(1, Math.max(0, (elapsed - FINISH_DIVE_DURATION) / FINISH_REACTION_SECONDS));
    const wink = Math.sin(Math.PI * easeInOut((t - .10) / .34)) ** 2;
    const doubleTake = Math.sin(Math.PI * easeInOut((t - .48) / .37)) ** 2;
    const settle = 1 - easeInOut(t / .24);
    return {
        wobble: finishChoreography(1, start).eggWobble * settle + .05 * wink - .027 * doubleTake,
        blinkLeft: .83 * wink + .19 * doubleTake,
        blinkRight: .19 * wink + .77 * doubleTake,
        grin: .22 * wink + .42 * doubleTake,
    };
}
export const EGG_MOUTH_Y = -.82;
export const EGG_MOUTH_Z = 1.64;
export const EGG_FINAL_Z = -14.5;
export const EGG_FINAL_Y = 3.8;
const ENTRY = .82;

type FinishStart = {
    eggZ: number; eggY: number; runnerX: number; runnerY: number;
    eggStartScale?: number; headCenterY?: number; headCenterZ?: number;
};

export function finishChoreography(progress: number, start: FinishStart) {
    const t = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
    const approach = easeInOut(t / .48);
    const center = easeInOut(t / .53);
    const approachRun = easeInOut(t / .46);
    const dive = easeInOut((t - .38) / (ENTRY - .38));
    const dip = easeInOut(t / .19);
    const lift = Math.sin(dive * Math.PI) * .96;
    const after = Math.max(0, t - ENTRY);
    const entered = t >= ENTRY;
    const wobble = entered ? Math.sin(after * 39) * (1 - easeInOut(after / .18)) * .082 : 0;
    const eggZ = blend(start.eggZ, EGG_FINAL_Z, approach);
    const eggY = blend(start.eggY, EGG_FINAL_Y, approach);
    const eggScale = blend(start.eggStartScale ?? 1, 1.1, approach);
    const mouthY = eggY + EGG_MOUTH_Y * (eggScale - wobble);
    const mouthZ = eggZ + EGG_MOUTH_Z * eggScale;
    // The body, rather than its ground-level origin, is aimed at the mouth.
    const runnerY = blend(start.runnerY, .03, dip) * (1 - dive) +
        (mouthY - (start.headCenterY ?? 0)) * dive + lift;
    const progressToPlane = easeInOut((t - .38) / (ENTRY - .38));
    const tunnelDepth = easeInOut(after / (1 - ENTRY)) * .98;
    const runnerZ = blend(blend(0, -3.05, approachRun), mouthZ - (start.headCenterZ ?? 0), progressToPlane) - tunnelDepth;
    const anticipation = Math.sin(Math.PI * easeInOut((t - .10) / .35)) ** 2;
    const swallow = easeInOut(after / .14);

    return {
        eggZ, eggY, eggScale, eggWobble: wobble,
        jaw: easeInOut((t - .38) / .27) * (1 - swallow),
        eyeSquint: Math.sin(Math.PI * swallow) ** 2,
        mouthY, mouthZ,
        runnerX: blend(start.runnerX, 0, center),
        runnerY, runnerZ,
        runnerPitch: (Math.sin(dive * Math.PI * 2) * .31) + anticipation * .20,
        brace: anticipation,
        runnerScale: 1 - easeInOut(after / .14),
        lensBlend: easeInOut(t / .67),
        dollyBlend: easeInOut((t - .20) / .67),
        entered,
    };
}
