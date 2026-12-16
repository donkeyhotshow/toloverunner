import { describe, expect, it } from 'vitest';
import { powerupAuraOpacity } from '../../../components/World/powerupAura';

describe('power-up aura expiry feedback', () => {
  it('preserves the authored material opacity outside the warning window', () => {
    expect(powerupAuraOpacity(0.28, 2.01, 0)).toBeCloseTo(0.28);
    expect(powerupAuraOpacity(0.85, 5, 3)).toBeCloseTo(0.85);
    expect(powerupAuraOpacity(0.9, 0, 3)).toBeCloseTo(0.9);
  });

  it('pulses each aura relative to its own base opacity and expiry timer', () => {
    const pulse = 0.35 + (Math.sin(1.25 * 18) * 0.5 + 0.5) * 0.65;
    expect(powerupAuraOpacity(0.28, 10, 1.25)).toBeCloseTo(0.28);
    expect(powerupAuraOpacity(0.85, 1, 1.25)).toBeCloseTo(0.85 * pulse);
    expect(powerupAuraOpacity(0.9, 5, 1.25)).toBeCloseTo(0.9);
  });

  it('clamps invalid opacity and handles non-finite animation time', () => {
    expect(powerupAuraOpacity(2, 1, Number.NaN)).toBeCloseTo(0.675);
    expect(powerupAuraOpacity(-1, 1, 0)).toBe(0);
    expect(powerupAuraOpacity(Number.NaN, 1, 0)).toBe(0);
  });
});
