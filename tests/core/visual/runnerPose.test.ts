import { describe, it, expect } from 'vitest';
import { getRunnerPhase, runnerScaleY, shadowOpacity } from '../../../components/player/runnerPose';
import { getTrackLayout, ROAD_SURFACE_Y } from '../../../components/World/trackLayout';

describe('runner visual states', () => {
  it('keeps a distinct silhouette for rising, falling, slide, dash, and landing', () => {
    expect(getRunnerPhase(true, 0)).toBe('run');
    expect(getRunnerPhase(false, 0)).toBe('jump');
    expect(getRunnerPhase(false, -2)).toBe('fall');
    expect(runnerScaleY('jump', false, false, 0)).toBeGreaterThan(1);
    expect(runnerScaleY('fall', false, false, 0)).toBeLessThan(1);
    expect(runnerScaleY('run', true, false, 0)).toBeLessThan(runnerScaleY('run', false, true, 0));
    expect(runnerScaleY('run', false, false, 1)).toBeLessThan(runnerScaleY('run', false, false, 0));
    expect(shadowOpacity(3)).toBeLessThan(shadowOpacity(0));
  });

  it('covers the play area with walls outside the lane envelope', () => {
    const layout = getTrackLayout(9);
    expect(layout.centerZ + layout.length / 2).toBeGreaterThan(12);
    expect(layout.centerZ - layout.length / 2).toBeLessThan(-400);
    expect(layout.wallX).toBeGreaterThan(4.5);
    expect(ROAD_SURFACE_Y).toBeLessThan(0);
  });
});
