import { describe, expect, it } from 'vitest';
import { LANE_WIDTH, STARTING_LANES } from '../../constants';
import { laneToX, validateLane, validateLaneX, xToLane, MIN_LANE_INDEX, MAX_LANE_INDEX } from '../../utils/laneUtils';

describe('three-lane road geometry', () => {
  it('keeps movement limits consistent with the rendered road width', () => {
    expect(STARTING_LANES).toBe(3);
    expect(MIN_LANE_INDEX).toBe(-1);
    expect(MAX_LANE_INDEX).toBe(1);
    expect(laneToX(-1)).toBe(-LANE_WIDTH);
    expect(laneToX(0)).toBe(0);
    expect(laneToX(1)).toBe(LANE_WIDTH);
  });

  it('clamps lane and world-space input to the outer playable lanes', () => {
    expect(validateLane(-2)).toBe(-1);
    expect(validateLane(2)).toBe(1);
    expect(xToLane(-100)).toBe(-1);
    expect(xToLane(100)).toBe(1);
    expect(validateLaneX(-100)).toBe(-LANE_WIDTH);
    expect(validateLaneX(100)).toBe(LANE_WIDTH);
  });

  it('maps each lane centre inside the road boundaries', () => {
    const roadHalfWidth = STARTING_LANES * LANE_WIDTH / 2;
    for (let lane = MIN_LANE_INDEX; lane <= MAX_LANE_INDEX; lane++) {
      expect(Math.abs(laneToX(lane))).toBeLessThan(roadHalfWidth);
    }
  });
});
