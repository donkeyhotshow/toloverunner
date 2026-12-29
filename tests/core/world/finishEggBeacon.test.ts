import { describe, expect, it } from 'vitest';
import { EGG_MAX_SCREEN_SCALE, EGG_MIN_SCREEN_HEIGHT_PX, finishEggApproachProgress, horizonEggScale, screenSpaceEggScale } from '../../../components/World/organicCourse';

describe('finish egg horizon beacon', () => {
  it('grows from a distant landmark to full size across the final approach', () => {
    expect(horizonEggScale(3000)).toBeCloseTo(0.6);
    expect(horizonEggScale(2000)).toBeGreaterThan(0.6);
    expect(horizonEggScale(1625)).toBeCloseTo(0.8);
    expect(horizonEggScale(1000)).toBeGreaterThan(horizonEggScale(1625));
    expect(horizonEggScale(500)).toBeGreaterThan(horizonEggScale(1000));
    expect(horizonEggScale(250)).toBeCloseTo(1);
  });

  it('raises the beacon scale when its projected size would fall below the screen-space floor', () => {
    const scale = screenSpaceEggScale(108, 844, 60);
    const projectedHeight = 3.3 * scale * 844 / (108 * Math.tan(Math.PI / 6));
    expect(projectedHeight).toBeCloseTo(EGG_MIN_SCREEN_HEIGHT_PX, 5);
    expect(screenSpaceEggScale(108, 568, 60)).toBeGreaterThan(scale);
  });

  it('caps screen-space scaling and safely ignores invalid camera dimensions', () => {
    expect(screenSpaceEggScale(10000, 320, 75)).toBe(EGG_MAX_SCREEN_SCALE);
    expect(screenSpaceEggScale(0, 844, 60)).toBe(0);
    expect(screenSpaceEggScale(100, 0, 60)).toBe(0);
    expect(screenSpaceEggScale(100, 844, 180)).toBe(0);
  });

  it('keeps the last 15 m visually continuous into the final scene', () => {
    const at15 = finishEggApproachProgress(15);
    const at13 = finishEggApproachProgress(13);
    const at0 = finishEggApproachProgress(0);
    expect(at15).toBeGreaterThan(0.98);
    expect(at13).toBeGreaterThan(at15);
    expect(at0).toBe(1);
    expect(at0 - at13).toBeLessThan(0.01);
    expect(horizonEggScale(13)).toBeCloseTo(1, 2);
  });

  it('brings the egg down and forward only in the final 250 m', () => {
    expect(finishEggApproachProgress(250)).toBe(0);
    expect(finishEggApproachProgress(125)).toBeCloseTo(0.5);
    expect(finishEggApproachProgress(0)).toBe(1);
  });

  it('adapts to shortened QA finish distances', () => {
    expect(horizonEggScale(1000, 1000)).toBeCloseTo(0.6);
    expect(horizonEggScale(250, 1000)).toBeCloseTo(1);
    expect(horizonEggScale(250, 250)).toBeCloseTo(1);
  });

  it('clamps scale outside the beacon distance window', () => {
    expect(horizonEggScale(5000)).toBeCloseTo(0.6);
    expect(horizonEggScale(0)).toBeCloseTo(1);
  });
});
