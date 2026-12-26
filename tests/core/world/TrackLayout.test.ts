import { describe, expect, it } from 'vitest';
import { ROAD_CURVATURE, ROAD_SURFACE_Y, getTrackLayout } from '../../../components/World/trackLayout';
import { LANE_WIDTH, STARTING_LANES } from '../../../constants';

describe('rendered track alignment', () => {
  it('keeps the road in the same flat world space as pickups and the runner', () => {
    expect(ROAD_CURVATURE).toBe(0);
    expect(ROAD_SURFACE_Y).toBeLessThan(0);
  });

  it('sizes the visible road to contain all three lane centres', () => {
    const width = STARTING_LANES * LANE_WIDTH;
    const layout = getTrackLayout(width);
    expect(layout.wallX).toBeGreaterThan(width / 2);
    for (const lane of [-1, 0, 1]) {
      expect(Math.abs(lane * LANE_WIDTH)).toBeLessThan(width / 2);
    }
  });
});
