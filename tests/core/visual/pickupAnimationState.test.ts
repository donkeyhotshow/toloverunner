import { describe, expect, it } from 'vitest';
import {
  advancePickupAnimation,
  beginMagnetPull,
  endMagnetPull,
  beginPickupCollect,
  createPickupAnimationState,
  resetPickupAnimation,
  writePickupAnimation,
} from '../../../core/visual/pickupAnimationState';

describe('pickup animation lifecycle', () => {
  it('keeps a deterministic track cycle in idle', () => {
    const a = createPickupAnimationState(7);
    const b = createPickupAnimationState(7);
    const outA = { phase: a.phase, progress: 0, bob: 0, depth: 0, spin: 0, squash: 1, opacity: 1 };
    const outB = { ...outA };
    advancePickupAnimation(a, 0.05);
    advancePickupAnimation(b, 0.05);
    writePickupAnimation(a, 1.25, outA);
    writePickupAnimation(b, 999, outB);
    expect(outA).toEqual(outB);
    expect(outA.opacity).toBe(1);
  });

  it('clamps idle time to 50ms and ignores invalid frame deltas', () => {
    const state = createPickupAnimationState(1);
    advancePickupAnimation(state, 10);
    expect(state.elapsed).toBeCloseTo(0.05);
    advancePickupAnimation(state, Number.NaN);
    expect(state.elapsed).toBeCloseTo(0.05);
  });

  it('transitions magnet to collect and ignores a duplicate collect', () => {
    const state = createPickupAnimationState(2);
    expect(beginMagnetPull(state)).toBe(true);
    expect(beginPickupCollect(state)).toBe(true);
    expect(beginPickupCollect(state)).toBe(false);
    advancePickupAnimation(state, 0.04);
    expect(state.phase).toBe('COLLECTED');
    for (let i = 0; i < 6; i++) advancePickupAnimation(state, 0.05);
    expect(state.phase).toBe('POOLED');
  });

  it('holds magnet pull beyond the former 0.22s visual pulse', () => {
    const state = createPickupAnimationState(5);
    expect(beginMagnetPull(state)).toBe(true);
    for (let i = 0; i < 12; i++) advancePickupAnimation(state, 0.05);
    expect(state.phase).toBe('MAGNET_PULL');
    expect(state.elapsed).toBeCloseTo(0.6);
  });

  it('returns to idle when the pickup leaves the magnet radius', () => {
    const state = createPickupAnimationState(6);
    expect(beginMagnetPull(state)).toBe(true);
    advancePickupAnimation(state, 0.05);
    expect(endMagnetPull(state)).toBe(true);
    expect(state.phase).toBe('TRACK_IDLE');
    expect(state.elapsed).toBe(0);
    expect(endMagnetPull(state)).toBe(false);
  });

  it('transitions from a long magnet pull to collected only on the collect signal', () => {
    const state = createPickupAnimationState(7);
    beginMagnetPull(state);
    for (let i = 0; i < 10; i++) advancePickupAnimation(state, 0.05);
    expect(state.phase).toBe('MAGNET_PULL');
    expect(beginPickupCollect(state)).toBe(true);
    expect(state.phase).toBe('COLLECTED');
  });

  it('collapses a collected pickup to zero scale while fading out', () => {
    const state = createPickupAnimationState(11);
    const output = { phase: state.phase, progress: 0, bob: 0, depth: 0, spin: 0, squash: 1, opacity: 1 };
    beginMagnetPull(state);
    advancePickupAnimation(state, 0.05);
    expect(state.phase).toBe('MAGNET_PULL');
    expect(beginPickupCollect(state)).toBe(true);
    advancePickupAnimation(state, 0.05);
    writePickupAnimation(state, 1, output);
    expect(output.phase).toBe('COLLECTED');
    expect(output.squash).toBeLessThan(1);
    expect(output.opacity).toBeLessThan(1);
    advancePickupAnimation(state, 0.05);
    writePickupAnimation(state, 1, output);
    expect(output.squash).toBeLessThan(0.8);
    for (let i = 0; i < 5; i++) advancePickupAnimation(state, 0.05);
    writePickupAnimation(state, 1, output);
    expect(output.phase).toBe('POOLED');
    expect(output.opacity).toBe(0);
  });

  it('clamps large frame steps and resets all visual lifecycle state', () => {
    const state = createPickupAnimationState(3);
    beginMagnetPull(state);
    advancePickupAnimation(state, 10);
    expect(state.elapsed).toBeCloseTo(0.05);
    resetPickupAnimation(state);
    const output = { phase: state.phase, progress: 1, bob: 1, depth: 1, spin: 1, squash: 2, opacity: 1 };
    writePickupAnimation(state, 4, output);
    expect(output).toEqual({ phase: 'POOLED', progress: 0, bob: 0, depth: 0, spin: 0, squash: 1, opacity: 0 });
  });

  it('cleans up immediately when reset interrupts the collect phase', () => {
    const state = createPickupAnimationState(4);
    beginPickupCollect(state);
    advancePickupAnimation(state, 0.05);
    resetPickupAnimation(state);
    expect(state.phase).toBe('POOLED');
    expect(state.elapsed).toBe(0);
    expect(beginPickupCollect(state)).toBe(false);
  });
});


  it('moves collected pickups away from the runner silhouette before pooling', () => {
    const state = createPickupAnimationState(13);
    const output = { phase: state.phase, progress: 0, bob: 0, depth: 0, spin: 0, squash: 1, opacity: 1 };
    beginPickupCollect(state);
    advancePickupAnimation(state, 0.10);
    writePickupAnimation(state, 1, output);
    expect(output.phase).toBe('COLLECTED');
    expect(output.depth).toBeLessThan(0);
    expect(output.bob).toBeLessThan(0);
    expect(output.opacity).toBeLessThan(1);
    for (let i = 0; i < 5; i++) advancePickupAnimation(state, 0.05);
    writePickupAnimation(state, 1, output);
    expect(output.phase).toBe('POOLED');
    expect(output.opacity).toBe(0);
  });
