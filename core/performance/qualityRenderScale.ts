/**
 * Maps the adaptive quality profile to a bounded WebGL pixel ratio.
 * Mobile/coarse-pointer devices stay at 1x to avoid filling the GPU with
 * high-density backing buffers; desktop devices use conservative profile caps.
 */
const DESKTOP_PIXEL_RATIO_CAPS = [0.85, 1, 1.25, 1.5] as const;

export function getQualityPixelRatio(
  quality: number,
  devicePixelRatio: number,
  isMobile: boolean,
): number {
  if (isMobile) return 1;

  const safeDeviceRatio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0
    ? devicePixelRatio
    : 1;
  const qualityIndex = Number.isInteger(quality) && quality >= 0 && quality < DESKTOP_PIXEL_RATIO_CAPS.length
    ? quality
    : 1;
  const qualityCap = DESKTOP_PIXEL_RATIO_CAPS[qualityIndex] ?? 1;

  return Math.min(qualityCap, Math.max(0.5, safeDeviceRatio));
}
