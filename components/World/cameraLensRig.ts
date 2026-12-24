/** Pure camera-lens and rig limits shared by runtime and visual regression tests. */

export const CAMERA_LENS_LIMITS = {
  minFov: 52,
  maxFov: 66,
  referenceAspect: 390 / 844,
  aspectGain: 5.5,
  maxLaneRoll: 0.038,
  damageFovKick: 1.2,
} as const;

export function adaptiveCameraFov(baseFov: number, aspect: number): number {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : CAMERA_LENS_LIMITS.referenceAspect;
  const aspectOffset = (safeAspect - CAMERA_LENS_LIMITS.referenceAspect) * CAMERA_LENS_LIMITS.aspectGain;
  return clampCameraFov(baseFov + aspectOffset);
}

export function clampCameraFov(fov: number): number {
  if (!Number.isFinite(fov)) return 58;
  return Math.min(CAMERA_LENS_LIMITS.maxFov, Math.max(CAMERA_LENS_LIMITS.minFov, fov));
}

export function clampLaneRoll(roll: number): number {
  if (!Number.isFinite(roll)) return 0;
  return Math.min(CAMERA_LENS_LIMITS.maxLaneRoll, Math.max(-CAMERA_LENS_LIMITS.maxLaneRoll, roll));
}

/** Keep the legacy combat tilt independent from the much smaller lane-change impulse. */
export function composeCameraRoll(dutchTilt: number, laneRoll: number): number {
  return (Number.isFinite(dutchTilt) ? dutchTilt : 0) + clampLaneRoll(laneRoll);
}

/** Increase FOV with speed without reversing the slope when the adaptive base exceeds the nominal ceiling. */
export function speedAdjustedCameraFov(baseFov: number, maxFov: number, speedT: number): number {
  const progress = Number.isFinite(speedT) ? Math.min(1, Math.max(0, speedT)) : 0;
  return baseFov + progress * Math.max(0, maxFov - baseFov);
}
