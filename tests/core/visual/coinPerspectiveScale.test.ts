import { describe, expect, it } from 'vitest';
import {
  COIN_EDGE_FULL,
  COIN_EDGE_MIN_FACTOR,
  COIN_EDGE_SOFT_START,
  COIN_SCALE_MIN,
  COIN_SCALE_NEAR,
  coinDepthScale,
  coinEdgeFactor,
  coinPerspectiveScale,
} from '../../../core/visual/coinPerspectiveScale';

describe('coinPerspectiveScale', () => {
  it('matches the previous depth floor and near size at center lane', () => {
    expect(coinDepthScale(0)).toBeCloseTo(COIN_SCALE_NEAR, 5);
    expect(coinDepthScale(-22)).toBeCloseTo(COIN_SCALE_NEAR, 5);
    expect(coinDepthScale(-1000)).toBe(COIN_SCALE_MIN);
    expect(coinPerspectiveScale(0, 0)).toBeCloseTo(COIN_SCALE_NEAR, 5);
  });

  it('does not attenuate inside the soft-start band', () => {
    expect(coinEdgeFactor(0)).toBe(1);
    expect(coinEdgeFactor(COIN_EDGE_SOFT_START)).toBe(1);
    expect(coinEdgeFactor(-COIN_EDGE_SOFT_START)).toBe(1);
  });

  it('attenuates toward the frame edge without going below the min factor', () => {
    expect(coinEdgeFactor(COIN_EDGE_FULL)).toBe(COIN_EDGE_MIN_FACTOR);
    expect(coinEdgeFactor(-COIN_EDGE_FULL)).toBe(COIN_EDGE_MIN_FACTOR);
    expect(coinEdgeFactor(COIN_EDGE_FULL + 2)).toBe(COIN_EDGE_MIN_FACTOR);
    const mid = coinEdgeFactor((COIN_EDGE_SOFT_START + COIN_EDGE_FULL) / 2);
    expect(mid).toBeGreaterThan(COIN_EDGE_MIN_FACTOR);
    expect(mid).toBeLessThan(1);
  });

  it('keeps edge coins smaller than center coins at the same depth', () => {
    const z = -5;
    const center = coinPerspectiveScale(z, 0);
    const edge = coinPerspectiveScale(z, COIN_EDGE_FULL);
    expect(edge).toBeLessThan(center);
    expect(edge).toBeGreaterThan(0);
  });

  it('never returns NaN, negative, or zero for hostile inputs', () => {
    const samples: Array<[number, number]> = [
      [Number.NaN, Number.NaN],
      [Number.POSITIVE_INFINITY, 0],
      [0, Number.NEGATIVE_INFINITY],
      [-1e9, 1e9],
      [0, 0],
    ];
    for (const [z, x] of samples) {
      const size = coinPerspectiveScale(z, x);
      expect(Number.isFinite(size)).toBe(true);
      expect(size).toBeGreaterThan(0);
    }
  });
});
