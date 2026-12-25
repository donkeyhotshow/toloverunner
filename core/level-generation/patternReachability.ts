/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Static safe-route checks for LevelSegment patterns.
 * This is a conservative lane-occupancy check, not a physics simulation.
 */

import { ExtendedObstacleType } from './LevelObjectTypes';
import type { LevelSegment, PatternElement } from './LevelPatternLibrary';

const PICKUP_TYPES = new Set(['coin', 'crystal', 'magnet', 'shield']);
const LANES = [-1, 0, 1] as const;

/** Types the runner can clear without leaving the lane (jump / slide). */
const VERTICAL_ESCAPE = new Set<string>([
  ExtendedObstacleType.JUMP_ONLY,
  ExtendedObstacleType.SLIDE_ONLY,
  ExtendedObstacleType.CELL_MEMBRANE,
  // The live physics engine treats a worm approached from above as a rideable trampoline.
  ExtendedObstacleType.GLOBUS_WORM,
]);

function isBlocking(el: PatternElement): boolean {
  return !PICKUP_TYPES.has(String(el.type));
}

function canVerticallyClear(el: PatternElement): boolean {
  return VERTICAL_ESCAPE.has(String(el.type)) || el.yLevel === 'hi' || el.yLevel === 'low';
}

/**
 * Returns false if the tolerance is invalid, blocker coordinates are invalid,
 * or all three lanes are blocked within one collision window without a
 * vertical escape. Anchored windows avoid rounding-boundary false negatives.
 */
export function segmentHasSafeRoute(segment: LevelSegment, zTolerance = 2): boolean {
  if (!Number.isFinite(zTolerance) || zTolerance <= 0) return false;

  const blockers = segment.elements.filter(isBlocking);
  if (blockers.length === 0) return true;
  if (blockers.some(el => !Number.isFinite(el.z))) return false;

  for (const anchor of blockers) {
    const window = blockers.filter(el => Math.abs(el.z - anchor.z) <= zTolerance);
    const allLanesBlocked = LANES.every(lane => window.some(el => el.lane === lane));
    if (!allLanesBlocked) continue;

    const everyLaneHasEscape = LANES.every(lane => {
      const laneBlockers = window.filter(el => el.lane === lane);
      return laneBlockers.length > 0 && laneBlockers.every(canVerticallyClear);
    });

    if (!everyLaneHasEscape) return false;
  }

  return true;
}

export function listUnsafePatterns(patterns: LevelSegment[]): string[] {
  return patterns.filter(pattern => !segmentHasSafeRoute(pattern)).map(pattern => pattern.id);
}
