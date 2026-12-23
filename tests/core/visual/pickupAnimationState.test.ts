import { describe, expect, it } from 'vitest';
import {
  advancePickupAnimation,
  beginMagnetPull,
  beginPickupCollect,
  createPickupAnimationState,
  endMagnetPull,
  resetPickupAnimation,
  writePickupAnimation,
} from '../../../core/visual/pickupAnimationState';

describe('pickupAnimationState', () => {
  it('keeps a deterministic track cycle in idle', () => {
    const a = createPickupAnimationState(7);
    const b = createPickupAnimationState(7);
    const outA = { phase: a.phase, progress: 0, bob: 0, depth: 0, spin: 0, squash: 1, opacity: 1 };
    const outB = { ...outA };
    advancePickupAnimation(a, 0.05);
    advancePickupAnimation(b, 0.05);
    writePickupAnimation(a, 999, outA);
    writePickupAnimation(b, 999, outB);
    expect(outA).toEqual(outB);
    expect(outA.opacity).toBe(1);
    expect(outA.depth).toBe(0);
  });

  it('clamps idle time to 50ms and ignores invalid frame deltas', () => {
    const state = createPickupAnimationState(1);
    advancePickupAnimation(state, 10);
    expect(state.elapsed).toBeCloseTo(0.05);
    advancePickupAnimation(state, Number.NaN);
    expect(state.elapsed).toBeCloseTo(0.05);
  });

  it('starts magnet pull only from idle', () => {
    const state = createPickupAnimationState(2);
    expect(beginMagnetPull(state)).toBe(true);
    expect(state.phase).toBe('MAGNET_PULL');
    expect(beginMagnetPull(state)).toBe(false);
  });

  it('ends magnet pull when leaving the radius', () => {
    const state = createPickupAnimationState(3);
    beginMagnetPull(state);
    expect(endMagnetPull(state)).toBe(true);
    expect(state.phase).toBe('TRACK_IDLE');
  });

  it('collect collapses scale and pushes depth away from the silhouette', () => {
    const state = createPickupAnimationState(4);
    beginPickupCollect(state);
    advancePickupAnimation(state, 0.1);
    const output = { phase: state.phase, progress: 0, bob: 0, depth: 0, spin: 0, squash: 1, opacity: 1 };
    writePickupAnimation(state, 1, output);
    expect(output.phase).toBe('COLLECTED');
    expect(output.squash).toBeLessThan(1);
    expect(output.opacity).toBeLessThan(1);
    expect(output.depth).toBeGreaterThan(0);
    advancePickupAnimation(state, 0.05);
    writePickupAnimation(state, 1, output);
    expect(output.squash).toBeLessThan(0.8);
  });

  it('resets to pooled with zero depth', () => {
    const state = createPickupAnimationState(5);
    beginPickupCollect(state);
    advancePickupAnimation(state, 10);
    expect(state.elapsed).toBeCloseTo(0.05);
    resetPickupAnimation(state);
    const output = { phase: state.phase, progress: 1, bob: 1, depth: 1, spin: 1, squash: 2, opacity: 1 };
    writePickupAnimation(state, 4, output);
    expect(output).toEqual({ phase: 'POOLED', progress: 0, bob: 0, depth: 0, spin: 0, squash: 1, opacity: 0 });
  });

  it('cleans up immediately when reset interrupts the collect phase', () => {
    const state = createPickupAnimationState(6);
    beginPickupCollect(state);
    resetPickupAnimation(state);
    expect(state.phase).toBe('POOLED');
  });
});
