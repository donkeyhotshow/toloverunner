import { describe, expect, it } from 'vitest';
import {
  adaptiveCameraFov,
  clampCameraFov,
  clampLaneRoll,
  composeCameraRoll,
  speedAdjustedCameraFov,
  CAMERA_LENS_LIMITS,
} from '../../../components/World/cameraLensRig';

describe('camera lens and rig limits', () => {
  it('keeps the 390x844 portrait lens close to the authored base FOV', () => {
    expect(adaptiveCameraFov(58, 390 / 844)).toBeCloseTo(58);
  });

  it('adapts to aspect changes without exceeding safe FOV limits', () => {
    expect(adaptiveCameraFov(58, 1)).toBeGreaterThan(58);
    expect(adaptiveCameraFov(58, 0.2)).toBeGreaterThanOrEqual(CAMERA_LENS_LIMITS.minFov);
    expect(adaptiveCameraFov(58, 4)).toBeLessThanOrEqual(CAMERA_LENS_LIMITS.maxFov);
    expect(clampCameraFov(Number.NaN)).toBe(58);
  });

  it('bounds lane-change roll to a subtle angular impulse', () => {
    expect(clampLaneRoll(1)).toBe(CAMERA_LENS_LIMITS.maxLaneRoll);
    expect(clampLaneRoll(-1)).toBe(-CAMERA_LENS_LIMITS.maxLaneRoll);
    expect(clampLaneRoll(Number.NaN)).toBe(0);
  });

  it('keeps speed FOV monotonic when the adaptive base exceeds the nominal ceiling', () => {
    expect(speedAdjustedCameraFov(66, 65, 0.75)).toBe(66);
    expect(speedAdjustedCameraFov(58, 65, 0.5)).toBeCloseTo(61.5);
    expect(speedAdjustedCameraFov(58, 65, 2)).toBe(65);
  });

  it('preserves combat Dutch tilt while independently bounding lane roll', () => {
    expect(composeCameraRoll(0.25, 1)).toBeCloseTo(0.25 + CAMERA_LENS_LIMITS.maxLaneRoll);
    expect(composeCameraRoll(-0.15, -1)).toBeCloseTo(-0.15 - CAMERA_LENS_LIMITS.maxLaneRoll);
    expect(composeCameraRoll(Number.NaN, 0.02)).toBeCloseTo(0.02);
  });
});
