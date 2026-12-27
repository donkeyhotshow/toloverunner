/**
 * Maps the adaptive quality profile to a bounded WebGL pixel ratio.
 * A touchscreen does not imply a weak GPU, so coarse-pointer devices follow the
 * same adaptive profile with tighter caps: LOW/MEDIUM stay at 1x (the adaptive
 * manager drops to these when FPS falls), HIGH renders at 1.25x and ULTRA at 1.5x.
 * Without this, a 3x iPhone display was always rendered at 1x and looked soft.
 */
const MOBILE_PIXEL_RATIO_CAPS = [1, 1, 1.25, 1.5] as const;
const DESKTOP_PIXEL_RATIO_CAPS = [0.85, 1, 1.25, 1.5] as const;

export function getQualityPixelRatio(
  quality: number,
  devicePixelRatio: number,
  isMobile: boolean,
): number {
  const safeDeviceRatio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0
    ? devicePixelRatio
    : 1;
  const qualityIndex = Number.isInteger(quality) && quality >= 0 && quality < DESKTOP_PIXEL_RATIO_CAPS.length
    ? quality
    : 1;
  const caps = isMobile ? MOBILE_PIXEL_RATIO_CAPS : DESKTOP_PIXEL_RATIO_CAPS;
  const qualityCap = caps[qualityIndex] ?? 1;
  const floor = isMobile ? 1 : 0.5;

  return Math.min(qualityCap, Math.max(floor, safeDeviceRatio));
}
