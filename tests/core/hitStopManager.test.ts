import { describe, expect, it } from 'vitest';
import { hitStopScaleAt, getHitStopManager, destroyHitStopManager } from '../../core/HitStopManager';

describe('hitStopScaleAt', () => {
  it('holds the freeze scale at the start and returns 1 once finished', () => {
    expect(hitStopScaleAt(0.08, 0.08, 0)).toBe(0);
    expect(hitStopScaleAt(0.06, 0.08, 0)).toBe(0);
    expect(hitStopScaleAt(0, 0.08, 0)).toBe(1);
    expect(hitStopScaleAt(-0.01, 0.08, 0)).toBe(1);
  });

  it('eases monotonically from the freeze scale back to normal speed', () => {
    let prev = -1;
    for (let r = 0.04; r > 0; r -= 0.004) {
      const v = hitStopScaleAt(r, 0.08, 0);
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeLessThanOrEqual(1);
      prev = v;
    }
    expect(prev).toBeGreaterThan(0.9);
  });

  it('keeps short freezes from spending more than half their time recovering', () => {
    expect(hitStopScaleAt(0.03, 0.04, 0.2)).toBe(0.2);
    expect(hitStopScaleAt(0.019, 0.04, 0.2)).toBeGreaterThan(0.2);
  });
});

describe('HitStopManager timing', () => {
  it('ends exactly on the original duration with a smooth ramp', () => {
    destroyHitStopManager();
    const m = getHitStopManager();
    m.trigger(0.08, 0);
    const scales: number[] = [];
    for (let i = 0; i < 6; i++) scales.push(m.update(0.016));
    expect(scales[0]).toBe(0);
    expect(scales.some(s => s > 0 && s < 1)).toBe(true);
    expect(scales[scales.length - 1]).toBe(1);
    expect(m.update(0.016)).toBe(1);
    destroyHitStopManager();
  });
});
