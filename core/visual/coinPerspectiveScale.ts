/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * Visual-only coin scale for mobile perspective.
 * Collision radius and pickup collection are unchanged by this helper.
 */

/** Depth floor used by the existing mobile coin cap. */
export const COIN_SCALE_MIN = 0.4;

/** Near-field base size before depth falloff. */
export const COIN_SCALE_NEAR = 0.48;

/**
 * World-X magnitude (lane units) where lateral edge attenuation begins.
 * Inside this band the depth-only size is kept unchanged.
 */
export const COIN_EDGE_SOFT_START = 0.85;

/**
 * World-X magnitude at full lateral attenuation (outer lane / frame edge).
 */
export const COIN_EDGE_FULL = 1.55;

/**
 * Minimum multiplier applied at the lateral edge so coins stay readable
 * but no longer dominate the frame.
 */
export const COIN_EDGE_MIN_FACTOR = 0.72;

function finiteOr(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

/**
 * Depth-based size used before edge attenuation.
 * Matches the prior formula: max(.40, .48 - max(0, -worldZ - 22) * .0017).
 */
export function coinDepthScale(worldZ: number): number {
  const z = finiteOr(worldZ, 0);
  const depth = Math.max(0, -z - 22);
  return Math.max(COIN_SCALE_MIN, COIN_SCALE_NEAR - depth * 0.0017);
}

/**
 * Lateral attenuation for coins near the left/right of the frame.
 * Pure function — safe to call from the instance update loop (no allocations).
 */
export function coinEdgeFactor(worldX: number): number {
  const ax = Math.abs(finiteOr(worldX, 0));
  if (ax <= COIN_EDGE_SOFT_START) return 1;
  if (ax >= COIN_EDGE_FULL) return COIN_EDGE_MIN_FACTOR;
  const t = (ax - COIN_EDGE_SOFT_START) / (COIN_EDGE_FULL - COIN_EDGE_SOFT_START);
  // Smoothstep for a soft roll-off at the frame edge.
  const s = t * t * (3 - 2 * t);
  return 1 - s * (1 - COIN_EDGE_MIN_FACTOR);
}

/**
 * Final visual coin scale (depth × edge). Always finite and >= COIN_SCALE_MIN * COIN_EDGE_MIN_FACTOR.
 */
export function coinPerspectiveScale(worldZ: number, worldX: number): number {
  const depth = coinDepthScale(worldZ);
  const edge = coinEdgeFactor(worldX);
  const size = depth * edge;
  if (!Number.isFinite(size) || size <= 0) return COIN_SCALE_MIN * COIN_EDGE_MIN_FACTOR;
  return size;
}
