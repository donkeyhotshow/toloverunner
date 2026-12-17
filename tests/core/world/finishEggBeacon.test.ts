import { describe, expect, it } from 'vitest';
import { horizonEggScale } from '../../../components/World/organicCourse';

describe('finish egg horizon beacon', () => {
  it('grows from a distant landmark to full size across the final approach', () => {
    expect(horizonEggScale(3000)).toBeCloseTo(0.6);
    expect(horizonEggScale(1625)).toBeCloseTo(0.8);
    expect(horizonEggScale(250)).toBeCloseTo(1);
  });

  it('adapts to shortened QA finish distances', () => {
    expect(horizonEggScale(1000, 1000)).toBeCloseTo(0.6);
    expect(horizonEggScale(250, 1000)).toBeCloseTo(1);
  });

  it('clamps scale outside the beacon distance window', () => {
    expect(horizonEggScale(5000)).toBeCloseTo(0.6);
    expect(horizonEggScale(0)).toBeCloseTo(1);
  });
});
