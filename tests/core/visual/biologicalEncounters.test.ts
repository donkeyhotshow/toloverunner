import { describe, expect, it } from 'vitest';
import {
  BACTERIA_INTERACTION_DISTANCE,
  BACTERIA_INTERACTION_MAX_OFFSET,
  bacteriaInteractionOffset,
  parasitePeek,
} from '../../../core/visual/biologicalEncounters';

describe('biological encounter choreography', () => {
  it('keeps bacteria bumps subtle and only active at close range', () => {
    expect(bacteriaInteractionOffset(BACTERIA_INTERACTION_DISTANCE, 1)).toBe(0);
    expect(bacteriaInteractionOffset(5, -1)).toBe(0);
    expect(bacteriaInteractionOffset(0, 1)).toBeLessThanOrEqual(BACTERIA_INTERACTION_MAX_OFFSET);
    expect(bacteriaInteractionOffset(0, 1)).toBeGreaterThan(0);
    expect(bacteriaInteractionOffset(0, -1)).toBeLessThan(0);
  });

  it('returns zero for invalid interaction distances', () => {
    expect(bacteriaInteractionOffset(Number.NaN, 1)).toBe(0);
    expect(bacteriaInteractionOffset(Infinity, -1)).toBe(0);
  });

  it('reveals a parasite progressively inside the approach window', () => {
    expect(parasitePeek(-80, 1, 0)).toBe(0);
    expect(parasitePeek(-41, 1, 0)).toBeGreaterThan(0.4);
    expect(parasitePeek(-24, 1, 0)).toBeGreaterThan(0.9);
    expect(parasitePeek(Number.NaN, 1, 0)).toBe(0);
  });
});
