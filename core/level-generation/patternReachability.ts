/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Static safe-route checks for LevelSegment patterns.
 * Does not simulate physics — only lane occupancy at discrete z-buckets.
 */

import { ExtendedObstacleType } from './LevelObjectTypes';
import type { LevelSegment, PatternElement } from './LevelPatternLibrary';

const PICKUP_TYPES = new Set(['coin', 'crystal', 'magnet', 'shield']);

/** Types the runner can clear without leaving the lane (jump / slide). */
const VERTICAL_ESCAPE = new Set<string>([
  ExtendedObstacleType.JUMP_ONLY,
  ExtendedObstacleType.SLIDE_ONLY,
  ExtendedObstacleType.CELL_MEMBRANE,
]);

function isBlocking(el: PatternElement): boolean {
  if (PICKUP_TYPES.has(String(el.type))) return false;
  return true;
}

function canVerticallyClear(el: PatternElement): boolean {
  return VERTICAL_ESCAPE.has(String(el.type)) || el.yLevel === 'hi' || el.yLevel === 'low';
}

/**
 * Returns false when every lane (-1,0,1) is occupied by a blocking obstacle
 * in the same z-bucket and none of those obstacles offer a vertical escape.
 */
export function segmentHasSafeRoute(segment: LevelSegment, zTolerance = 2): boolean {
  const blockers = segment.elements.filter(isBlocking);
  if (blockers.length === 0) return true;

  const buckets = new Map<number, PatternElement[]>();
  for (const el of blockers) {
    const key = Math.round(el.z / zTolerance) * zTolerance;
    const list = buckets.get(key) ?? [];
    list.push(el);
    buckets.set(key, list);
  }

  for (const group of buckets.values()) {
    const mainLanesBlocked = [-1, 0, 1].every(lane =>
      group.some(el => el.lane === lane)
    );
    if (!mainLanesBlocked) continue;

    const allClearable = [-1, 0, 1].every(lane => {
      const onLane = group.filter(el => el.lane === lane);
      return onLane.length > 0 && onLane.every(canVerticallyClear);
    });
    if (!allClearable) {
      return false;
    }
  }

  return true;
}

export function listUnsafePatterns(patterns: LevelSegment[]): string[] {
  return patterns.filter(p => !segmentHasSafeRoute(p)).map(p => p.id);
}
