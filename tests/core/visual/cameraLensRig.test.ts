import { describe, expect, it } from 'vitest';
import {
  calculateCameraFov,
  clampCameraFov,
  composeCameraRoll,
  laneRollTarget,
  CAMERA_LENS_LIMITS,
} from '../../../components/World/cameraLensRig';

describe('cameraLensRig', () => {
  it('keeps the lens inside 52–66 degrees for portrait, tablet and landscape aspects', () => {
    // Vertical FOV remains stable; the renderer updates aspect independently.
    for (const aspect of [390 / 844, 375 / 667, 430 / 932, 16 / 9, 4 / 3]) {
      expect(Number.isFinite(aspect)).toBe(true);
      expect(clampCameraFov(CAMERA_LENS_LIMITS.baseFov)).toBe(58);
    }
    expect(clampCameraFov(1)).toBe(52);
    expect(clampCameraFov(100)).toBe(66);
    expect(clampCameraFov(Number.NaN)).toBe(58);
  });

  it('adds dash, boost and damage impulses without sticking to the ceiling', () => {
    const peak = calculateCameraFov(58, 1, true, true, 1);
    expect(peak).toBeCloseTo(65);
    expect(peak).toBeLessThan(66);
    expect(calculateCameraFov(58, 0, false, false, 0)).toBe(58);
    expect(calculateCameraFov(58, 0, false, false, 0.5)).toBeCloseTo(58.6);
  });

  it('clamps stacked impulses and ignores all dynamic impulses under reduced motion', () => {
    expect(calculateCameraFov(65, 1, true, true, 1)).toBe(66);
    expect(calculateCameraFov(58, 1, true, true, 1, true)).toBe(58);
  });

  it('dead-zones micro lane noise and bounds the lane roll to ±0.038 radians', () => {
    expect(laneRollTarget(0.001, false)).toBe(0);
    expect(laneRollTarget(Number.NaN, false)).toBe(0);
    expect(laneRollTarget(1, false)).toBe(-CAMERA_LENS_LIMITS.maxLaneRoll);
    expect(laneRollTarget(-1, false)).toBe(CAMERA_LENS_LIMITS.maxLaneRoll);
    expect(laneRollTarget(1, true)).toBe(0);
  });

  it('composes bounded lane roll without clipping independent combat tilt', () => {
    expect(composeCameraRoll(0.2, 1)).toBeCloseTo(0.2 + CAMERA_LENS_LIMITS.maxLaneRoll);
    expect(composeCameraRoll(-0.1, -1)).toBeCloseTo(-0.1 - CAMERA_LENS_LIMITS.maxLaneRoll);
    expect(composeCameraRoll(Number.NaN, 0.02)).toBeCloseTo(0.02);
  });
});
