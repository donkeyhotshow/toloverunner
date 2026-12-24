import { describe, expect, it } from 'vitest';
import { hazardMotion } from '../../../core/visual/hazardMotion';

const kinds = ['jump', 'slide', 'dodge', 'weak'] as const;

describe('archetype-specific hazard motion', () => {
  it.each(kinds)('returns finite, bounded render-only motion for %s', (kind) => {
    for (let step = 0; step < 120; step += 1) {
      const pose = hazardMotion(kind, step / 30, 1.7, false);
      for (const value of Object.values(pose)) expect(Number.isFinite(value)).toBe(true);
      expect(Math.abs(pose.x)).toBeLessThanOrEqual(0.018);
      expect(Math.abs(pose.y)).toBeLessThanOrEqual(0.014);
      expect(Math.abs(pose.rotationX)).toBeLessThanOrEqual(0.001);
      expect(Math.abs(pose.rotationY)).toBeLessThanOrEqual(0.028);
      expect(Math.abs(pose.rotationZ)).toBeLessThanOrEqual(0.026);
      expect(pose.scaleX).toBeGreaterThanOrEqual(0.988);
      expect(pose.scaleX).toBeLessThanOrEqual(1.012);
      expect(pose.scaleY).toBeGreaterThanOrEqual(0.978);
      expect(pose.scaleY).toBeLessThanOrEqual(1.022);
      expect(pose.scaleZ).toBeGreaterThanOrEqual(0.988);
      expect(pose.scaleZ).toBeLessThanOrEqual(1.012);
    }
  });

  it('keeps the slide clearance gate completely rigid', () => {
    expect(hazardMotion('slide', 9.4, 2.1, false)).toEqual(hazardMotion('slide', 0, 0, true));
  });

  it('disables all procedural movement for reduced-motion users', () => {
    for (const kind of kinds) {
      expect(hazardMotion(kind, 4.2, 1.1, true)).toEqual(hazardMotion(kind, 0, 0, true));
    }
  });

  it('fails safely on invalid animation inputs', () => {
    expect(hazardMotion('dodge', Number.NaN, 1, false)).toEqual(hazardMotion('dodge', 0, 0, true));
  });
});
