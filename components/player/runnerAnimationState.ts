import {
  COMIC_BEAT_DURATION,
  COMIC_BEAT_PRIORITY,
  writeComicRunnerPose,
  type ComicBeat,
} from './comicRunnerPose';

export interface RunnerComicPose {
  lift: number;
  z: number;
  pitch: number;
  roll: number;
  xScale: number;
  yScale: number;
}

export interface RunnerAnimationState {
  beat: ComicBeat | null;
  elapsed: number;
}

/**
 * Visual-only state coordinator. Physics remains the source of movement truth;
 * this controller only sequences short readable acting beats on top of it.
 */
export function createRunnerAnimationState(): RunnerAnimationState {
  return { beat: null, elapsed: 0 };
}

export function triggerRunnerBeat(state: RunnerAnimationState, beat: ComicBeat): void {
  const current = state.beat;
  if (current && COMIC_BEAT_PRIORITY[current] > COMIC_BEAT_PRIORITY[beat]) return;
  state.beat = beat;
  state.elapsed = 0;
}

export function advanceRunnerAnimationState(state: RunnerAnimationState, delta: number): void {
  if (!state.beat) return;
  state.elapsed += Math.max(0, delta);
  if (state.elapsed >= COMIC_BEAT_DURATION[state.beat]) {
    state.beat = null;
    state.elapsed = 0;
  }
}

/** Writes into a caller-owned object so the render loop performs no pose allocation. */
export function writeRunnerComicPose(
  state: RunnerAnimationState,
  output: RunnerComicPose,
): boolean {
  if (!state.beat) return false;
  writeComicRunnerPose(state.beat, state.elapsed, output);
  return true;
}
