/**
 * Presentation-only biological encounter choreography.
 * Keep lateral displacement tiny: gameplay positions and collision bounds stay authoritative.
 */
export const BACTERIA_INTERACTION_DISTANCE = 2.8;
export const BACTERIA_INTERACTION_MAX_OFFSET = 0.14;

export function bacteriaInteractionOffset(distanceDelta: number, side: -1 | 1): number {
  if (!Number.isFinite(distanceDelta) || !Number.isFinite(side)) return 0;
  const distance = Math.abs(distanceDelta);
  if (distance >= BACTERIA_INTERACTION_DISTANCE) return 0;
  const proximity = 1 - distance / BACTERIA_INTERACTION_DISTANCE;
  const envelope = Math.sin(proximity * Math.PI / 2);
  return side * BACTERIA_INTERACTION_MAX_OFFSET * envelope;
}

/** A worm peeks into view only inside the readable approach window. */
export function parasitePeek(worldZ: number, time: number, phase: number): number {
  if (!Number.isFinite(worldZ) || !Number.isFinite(time) || !Number.isFinite(phase)) return 0;
  const approach = Math.max(0, Math.min(1, (worldZ + 58) / 34));
  const eased = approach * approach * (3 - 2 * approach);
  const pause = 0.94 + 0.06 * Math.sin(time * 1.7 + phase);
  return eased * pause;
}
