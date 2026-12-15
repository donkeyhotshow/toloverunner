/** Cosmetic transforms only. Collision geometry never reads these poses. */
export type ComicBeat = 'hit' | 'wipeout';

export function comicRunnerPose(beat: ComicBeat, time: number) {
    const t = Math.max(0, Math.min(1, time / 0.5));
    const pulse = Math.sin(t * Math.PI);
    const spring = Math.sin(t * Math.PI * 3) * (1 - t);
    const flat = beat === 'wipeout' ? t * t : 0;
    const compression = Math.max(0, Math.sin(Math.min(1, t * 3) * Math.PI));
    return { lift: 0.19 * pulse - 0.07 * flat, z: 0.24 * pulse + 0.12 * flat,
        pitch: 0.33 * pulse - 0.15 * flat, roll: 0.32 * spring + 0.28 * flat,
        xScale: 1 + 0.32 * compression + 0.26 * flat, yScale: 1 - 0.31 * compression - 0.54 * flat };
}
