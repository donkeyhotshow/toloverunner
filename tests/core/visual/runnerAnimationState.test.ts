import { describe, expect, it } from 'vitest';
import {
  advanceRunnerAnimationState,
  createRunnerAnimationState,
  triggerRunnerBeat,
  writeRunnerComicPose,
} from '../../../components/player/runnerAnimationState';

describe('runner animation state', () => {
  it('keeps a stronger collision beat over a near miss', () => {
    const state = createRunnerAnimationState();
    triggerRunnerBeat(state, 'hit');
    advanceRunnerAnimationState(state, 0.1);
    triggerRunnerBeat(state, 'nearMiss');
    expect(state.beat).toBe('hit');
    expect(state.elapsed).toBeCloseTo(0.1);
  });

  it('allows a fatal wipeout to replace a regular hit', () => {
    const state = createRunnerAnimationState();
    triggerRunnerBeat(state, 'hit');
    triggerRunnerBeat(state, 'wipeout');
    expect(state.beat).toBe('wipeout');
    expect(state.elapsed).toBe(0);
  });

  it('expires beats and writes into a reusable pose buffer', () => {
    const state = createRunnerAnimationState();
    const output = { lift: 0, z: 0, pitch: 0, roll: 0, xScale: 1, yScale: 1 };
    triggerRunnerBeat(state, 'fear');
    advanceRunnerAnimationState(state, 0.1);
    expect(writeRunnerComicPose(state, output)).toBe(true);
    expect(output.roll).not.toBe(0);
    advanceRunnerAnimationState(state, 0.5);
    expect(state.beat).toBeNull();
    expect(writeRunnerComicPose(state, output)).toBe(false);
  });
});
