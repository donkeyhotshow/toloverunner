/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Global Curve Configuration
// Straight track is intentional until curved-track gameplay is enabled.
export const CURVE_AMP = 0;
export const CURVE_FREQ = 0;

/**
 * CurveHelper - synchronized curvature for world objects.
 * Returned result objects are pooled and must be consumed immediately.
 */

type CurveSample = { x: number; y: number; rotY: number };

const CURVE_CACHE = new Map<number, CurveSample>();
const CACHE_STEP = 2;
const MAX_CACHE_SIZE = 1000;

// Fixed-size result pool. getCurveAt never creates a result object on a cache miss.
const RESULT_POOL: CurveSample[] = Array.from(
    { length: 200 },
    () => ({ x: 0, y: 0, rotY: 0 })
);
let poolIndex = 0;

function calculateCurveSample(z: number): CurveSample {
    return {
        x: Math.sin(z * CURVE_FREQ) * CURVE_AMP,
        y: 0,
        rotY: Math.atan(CURVE_AMP * CURVE_FREQ * Math.cos(z * CURVE_FREQ))
    };
}

export class CurveHelper {
    /**
     * Returns X/Y offset and Y rotation for a world Z position.
     * The pooled result must not be retained after the next pool cycle.
     */
    static getCurveAt(z: number): CurveSample {
        const cacheKey = Math.floor(z / CACHE_STEP) * CACHE_STEP;
        const cached = CURVE_CACHE.get(cacheKey);
        const cachedX = cached?.x ?? Math.sin(cacheKey * CURVE_FREQ) * CURVE_AMP;
        const cachedRotY = cached?.rotY ?? Math.atan(CURVE_AMP * CURVE_FREQ * Math.cos(cacheKey * CURVE_FREQ));

        // Cache only while below the fixed bound. When full, compute scalar values
        // directly instead of allocating temporary sample objects on every miss.
        if (!cached && CURVE_CACHE.size < MAX_CACHE_SIZE) {
            CURVE_CACHE.set(cacheKey, { x: cachedX, y: 0, rotY: cachedRotY });
        }

        const nextKey = cacheKey + CACHE_STEP;
        const next = CURVE_CACHE.get(nextKey);
        const nextX = next?.x ?? Math.sin(nextKey * CURVE_FREQ) * CURVE_AMP;
        const nextRotY = next?.rotY ?? Math.atan(CURVE_AMP * CURVE_FREQ * Math.cos(nextKey * CURVE_FREQ));

        if (!next && CURVE_CACHE.size < MAX_CACHE_SIZE) {
            CURVE_CACHE.set(nextKey, { x: nextX, y: 0, rotY: nextRotY });
        }

        const t = (z - cacheKey) / CACHE_STEP;
        const result = RESULT_POOL[poolIndex];
        poolIndex = (poolIndex + 1) % RESULT_POOL.length;

        result.x = cachedX + (nextX - cachedX) * t;
        result.y = 0;
        result.rotY = cachedRotY + (nextRotY - cachedRotY) * t;
        return result;
    }

    /** Clears cached curve samples. */
    static clearCache(): void {
        CURVE_CACHE.clear();
    }

    /** Returns only the Y rotation for a world Z position. */
    static getRotationAt(z: number): number {
        return Math.atan(CURVE_AMP * CURVE_FREQ * Math.cos(z * CURVE_FREQ));
    }
}
