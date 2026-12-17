import { describe, expect, it } from 'vitest';
import {
  bacteriaBreath,
  bacteriaLean,
  bacteriaSway,
  virusAttackMorph,
} from '../../../core/visual/enemyPersonality';

describe('enemy personality motion', () => {
  it('keeps lazy bacteria motion slow and within a restrained envelope', () => {
    expect(Math.abs(bacteriaSway('lazy', 1, 2))).toBeLessThanOrEqual(0.04);
    expect(Math.abs(bacteriaLean('lazy', 1, 2))).toBeLessThanOrEqual(0.025);
    expect(bacteriaBreath('lazy', 1, 2)).toBeGreaterThan(0.96);
    expect(bacteriaBreath('lazy', 1, 2)).toBeLessThan(1.04);
  });

  it('keeps nervous bacteria twitching intermittent rather than continuously', () => {
    const quietSway = bacteriaSway('nervous', 0, Math.PI);
    const activeSway = bacteriaSway('nervous', Math.PI / (2 * 0.9), 0);
    expect(Math.abs(quietSway)).toBeLessThan(0.01);
    expect(Math.abs(activeSway)).toBeGreaterThan(0.01);
    expect(Math.abs(activeSway)).toBeLessThanOrEqual(0.08);
  });

  it('gives confident and playful bacteria distinct bounded profiles', () => {
    expect(Math.abs(bacteriaSway('confident', 2, 1))).toBeLessThanOrEqual(0.035);
    expect(Math.abs(bacteriaLean('playful', 2, 1))).toBeLessThanOrEqual(0.08);
  });

  it('winds viruses up as they enter the threat window without changing collision data', () => {
    expect(virusAttackMorph(-80, 1, 0)).toBe(0);
    expect(virusAttackMorph(-24, 1, 0)).toBeGreaterThan(0.2);
    expect(virusAttackMorph(-24, 1, 0)).toBeLessThanOrEqual(1);
    expect(virusAttackMorph(Number.NaN, 1, 0)).toBe(0);
  });
});
