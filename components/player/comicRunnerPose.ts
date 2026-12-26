/** Cosmetic transforms only. Collision geometry never reads these poses. */
export type ComicBeat = 'hit' | 'wipeout' | 'fear' | 'nearMiss';

export const COMIC_BEAT_PRIORITY: Record<ComicBeat, number> = {
    nearMiss: 1,
    fear: 2,
    hit: 3,
    wipeout: 4,
};

export const COMIC_BEAT_DURATION: Record<ComicBeat, number> = {
    nearMiss: 0.34,
    fear: 0.42,
    hit: 0.5,
    wipeout: 0.5,
};

export interface ComicRunnerPose {
    lift: number;
    z: number;
    pitch: number;
    roll: number;
    xScale: number;
    yScale: number;
}

export function writeComicRunnerPose(beat: ComicBeat, time: number, output: ComicRunnerPose): void {
    const t = Math.max(0, Math.min(1, time / COMIC_BEAT_DURATION[beat]));
    const pulse = Math.sin(t * Math.PI);
    const spring = Math.sin(t * Math.PI * 3) * (1 - t);
    const flat = beat === 'wipeout' ? t * t : 0;
    const compression = Math.max(0, Math.sin(Math.min(1, t * 3) * Math.PI));
    const fear = beat === 'fear' ? pulse : 0;
    const nearMiss = beat === 'nearMiss' ? pulse : 0;
    output.lift = 0.19 * pulse + 0.035 * fear - 0.07 * flat;
    output.z = 0.24 * pulse + 0.12 * flat;
    output.pitch = 0.33 * pulse + 0.04 * fear - 0.15 * flat;
    output.roll = 0.32 * spring + 0.1 * fear + 0.08 * nearMiss + 0.28 * flat;
    output.xScale = 1 + 0.32 * compression + 0.07 * fear + 0.26 * flat;
    output.yScale = 1 - 0.31 * compression - 0.09 * fear - 0.54 * flat;
}

export function comicRunnerPose(beat: ComicBeat, time: number): ComicRunnerPose {
    const output: ComicRunnerPose = { lift: 0, z: 0, pitch: 0, roll: 0, xScale: 1, yScale: 1 };
    writeComicRunnerPose(beat, time, output);
    return output;
}
