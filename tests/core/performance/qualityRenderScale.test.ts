import { describe, expect, it } from 'vitest';
import { getComposerSamples, getQualityPixelRatio } from '../../../core/performance/qualityRenderScale';

describe('getQualityPixelRatio', () => {
  it('caps desktop render resolution by quality profile', () => {
    expect(getQualityPixelRatio(0, 2, false)).toBe(0.85);
    expect(getQualityPixelRatio(1, 2, false)).toBe(1);
    expect(getQualityPixelRatio(2, 2, false)).toBe(1.25);
    expect(getQualityPixelRatio(3, 2, false)).toBe(1.5);
  });

  it('never raises resolution above the device pixel ratio', () => {
    expect(getQualityPixelRatio(3, 1, false)).toBe(1);
    expect(getQualityPixelRatio(2, 0.75, false)).toBe(0.75);
  });

  it('lets coarse-pointer devices follow quality with tighter caps, never below 1x', () => {
    expect(getQualityPixelRatio(0, 3, true)).toBe(1);
    expect(getQualityPixelRatio(1, 3, true)).toBe(1);
    expect(getQualityPixelRatio(2, 3, true)).toBe(1.25);
    expect(getQualityPixelRatio(3, 3, true)).toBe(1.5);
    expect(getQualityPixelRatio(3, 2, true)).toBe(1.5);
    expect(getQualityPixelRatio(2, 1, true)).toBe(1);
    expect(getQualityPixelRatio(0, 0.8, true)).toBe(1);
  });

  it('uses a safe fallback for invalid device pixel ratios', () => {
    expect(getQualityPixelRatio(2, Number.NaN, false)).toBe(1);
    expect(getQualityPixelRatio(2, Number.POSITIVE_INFINITY, false)).toBe(1);
  });
});

describe('getComposerSamples', () => {
  it('smooths every tier except the LOW emergency tier', () => {
    expect(getComposerSamples(0)).toBe(0);
    expect(getComposerSamples(1)).toBe(4);
    expect(getComposerSamples(2)).toBe(4);
    expect(getComposerSamples(3)).toBe(4);
  });

  it('falls back to no MSAA for invalid quality values', () => {
    expect(getComposerSamples(Number.NaN)).toBe(0);
    expect(getComposerSamples(-1)).toBe(0);
  });
});
