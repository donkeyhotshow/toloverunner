import { blend, easeInOut } from '../../utils/visualTime';

/** Shared boundary for the last cinematic frame and first playable chase frame. */
export const RUNNER_CHASE = { y: 2.6, z: 7.4, fov: 58, targetY: .94, aimDepth: 5.6 } as const;
export const RUNNER_OPENING = { faceSeconds: .72, turnSeconds: .82, readySeconds: .16, reducedSeconds: .8 } as const;

export function runnerOpeningPose(seconds: number, reduced = false) {
    const time = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    const { faceSeconds, turnSeconds, readySeconds, reducedSeconds } = RUNNER_OPENING;
    const ready = time >= (reduced ? reducedSeconds : faceSeconds + turnSeconds + readySeconds);
    const turn = reduced ? Number(ready) : easeInOut((time - faceSeconds) / turnSeconds);
    const pullBack = reduced ? Number(ready) : easeInOut((time - faceSeconds) / (turnSeconds + readySeconds * .65));
    return {
        yaw: Math.PI * (1 - turn),
        ready,
        // Small lateral drift adds depth without crossing the player's viewing axis.
        cameraX: blend(.12, 0, pullBack),
        cameraY: blend(.68, RUNNER_CHASE.y, pullBack),
        cameraZ: blend(3.0, RUNNER_CHASE.z, pullBack),
        fov: blend(39, RUNNER_CHASE.fov, pullBack),
        targetY: blend(.51, RUNNER_CHASE.targetY, pullBack),
        targetZ: blend(0, RUNNER_CHASE.z - RUNNER_CHASE.aimDepth, pullBack),
        brace: Math.sin(turn * Math.PI) ** 2,
    };
}
