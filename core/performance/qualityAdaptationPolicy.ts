/** Number of independent 500ms samples required before emergency rendering mode. */
export const CRITICAL_FPS_SAMPLE_COUNT = 6;

export function isCriticalFpsSample(averageFps: number, fpsTrend: number): boolean {
  if (!Number.isFinite(averageFps) || !Number.isFinite(fpsTrend)) return false;
  return averageFps < 10 || (averageFps < 40 && fpsTrend < -2);
}

export function shouldEnableEmergencyQuality(
  averageFps: number,
  fpsTrend: number,
  consecutiveCriticalSamples: number,
  requiredSamples = CRITICAL_FPS_SAMPLE_COUNT,
): boolean {
  if (!Number.isFinite(consecutiveCriticalSamples) || !Number.isFinite(requiredSamples) || requiredSamples <= 0) {
    return false;
  }
  return isCriticalFpsSample(averageFps, fpsTrend) && consecutiveCriticalSamples >= requiredSamples;
}
