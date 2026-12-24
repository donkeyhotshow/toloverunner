import { describe, expect, it } from 'vitest';
import {
  CRITICAL_FPS_SAMPLE_COUNT,
  isCriticalFpsSample,
  shouldEnableEmergencyQuality,
} from '../../../core/performance/qualityAdaptationPolicy';

describe('critical FPS adaptation policy', () => {
  it('requires three seconds of independent 500ms critical samples', () => {
    expect(CRITICAL_FPS_SAMPLE_COUNT).toBe(6);
    expect(shouldEnableEmergencyQuality(8, 0, 5)).toBe(false);
    expect(shouldEnableEmergencyQuality(8, 0, 6)).toBe(true);
  });

  it('does not trigger emergency mode for a single trend dip', () => {
    expect(isCriticalFpsSample(35, -3)).toBe(true);
    expect(shouldEnableEmergencyQuality(35, -3, 2)).toBe(false);
  });

  it('rejects invalid measurements', () => {
    expect(isCriticalFpsSample(Number.NaN, -4)).toBe(false);
    expect(shouldEnableEmergencyQuality(8, 0, Number.NaN)).toBe(false);
  });
});
