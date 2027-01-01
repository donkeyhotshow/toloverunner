import { blend, easeInOut } from '../../utils/visualTime';

/** Shared boundary for the last cinematic frame and first playable chase frame. */
export const RUNNER_CHASE = { y: 3.0, z: 7.6, fov: 58, targetY: 1.15, aimDepth: 8 } as const;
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
        // Face beat stays readable but never fills the frame as a flat white disk (iPhone 00:01).
        cameraX: blend(.08, 0, pullBack),
        cameraY: blend(1.35, RUNNER_CHASE.y, pullBack),
        cameraZ: blend(5.15, RUNNER_CHASE.z, pullBack),
        fov: blend(48, RUNNER_CHASE.fov, pullBack),
        targetY: blend(.72, RUNNER_CHASE.targetY, pullBack),
        targetZ: blend(-0.6, RUNNER_CHASE.z - RUNNER_CHASE.aimDepth, pullBack),
        // Milder brace so НА СТАРТ! does not inflate the mesh (iPhone 00:02).
        brace: 0.55 * (Math.sin(turn * Math.PI) ** 2),
    };
}
