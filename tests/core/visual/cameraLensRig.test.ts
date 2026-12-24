import { describe, expect, it } from 'vitest';
import { adaptiveCameraFov, clampCameraFov, clampLaneRoll, CAMERA_LENS_LIMITS } from '../../../components/World/cameraLensRig';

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
});
