/** Pure camera-lens limits and motion targets. Kept allocation-free for the frame loop. */

export const CAMERA_LENS_LIMITS = {
  minFov: 52,
  maxFov: 66,
  baseFov: 58,
  maxLaneRoll: 0.038,
  laneRollDeadZone: 0.0015,
  laneRollSensitivity: 0.055,
  maxSpeedKick: 1.4,
  dashKick: 2.4,
  boostKick: 2,
  damageKick: 1.2,
} as const;

export function cameraViewportAspect(width: number, height: number): number {
  if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) return 390 / 844;
  return width / height;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function clampCameraFov(fov: number): number {
  if (!Number.isFinite(fov)) return CAMERA_LENS_LIMITS.baseFov;
  return Math.min(CAMERA_LENS_LIMITS.maxFov, Math.max(CAMERA_LENS_LIMITS.minFov, fov));
}

/** All active impulses are additive, then clamped once; releasing them returns to the base target. */
export function calculateCameraFov(
  baseFov: number,
  speedProgress: number,
  dashActive: boolean,
  boostActive: boolean,
  damagePulse: number,
  reducedMotion = false,
): number {
  const base = clampCameraFov(baseFov);
  if (reducedMotion) return base;
  const speedKick = clamp01(speedProgress) * CAMERA_LENS_LIMITS.maxSpeedKick;
  const damageKick = clamp01(damagePulse) * CAMERA_LENS_LIMITS.damageKick;
  const eventKick = (dashActive ? CAMERA_LENS_LIMITS.dashKick : 0)
    + (boostActive ? CAMERA_LENS_LIMITS.boostKick : 0);
  return clampCameraFov(base + speedKick + eventKick + damageKick);
}

/** A tiny dead zone removes interpolation noise before the lane impulse is damped by the caller. */
export function laneRollTarget(playerDeltaX: number, reducedMotion = false): number {
  if (reducedMotion || !Number.isFinite(playerDeltaX) || Math.abs(playerDeltaX) < CAMERA_LENS_LIMITS.laneRollDeadZone) return 0;
  const roll = -playerDeltaX * CAMERA_LENS_LIMITS.laneRollSensitivity;
  return Math.min(CAMERA_LENS_LIMITS.maxLaneRoll, Math.max(-CAMERA_LENS_LIMITS.maxLaneRoll, roll));
}

export function composeCameraRoll(dutchTilt: number, laneRoll: number): number {
  return (Number.isFinite(dutchTilt) ? dutchTilt : 0)
    + (Number.isFinite(laneRoll)
      ? Math.min(CAMERA_LENS_LIMITS.maxLaneRoll, Math.max(-CAMERA_LENS_LIMITS.maxLaneRoll, laneRoll))
      : 0);
}
