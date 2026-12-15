/** Countdown choreography is driven by rendered time, never by an independent DOM timer. */
export const RUNNER_OPENING = {
    faceSeconds: .68,
    turnSeconds: .73,
    readySeconds: .15,
    reducedSeconds: .8,
} as const;

export function runnerOpeningPose(seconds: number, reduced = false) {
    const time = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
    const { faceSeconds, turnSeconds, readySeconds, reducedSeconds } = RUNNER_OPENING;
    if (reduced) return { yaw: time < reducedSeconds ? Math.PI : 0, ready: time >= reducedSeconds };
    const turn = Math.min(1, Math.max(0, (time - faceSeconds) / turnSeconds));
    const ease = turn * turn * (3 - 2 * turn);
    return {
        yaw: Math.PI * (1 - ease),
        ready: time >= faceSeconds + turnSeconds + readySeconds,
    };
}
