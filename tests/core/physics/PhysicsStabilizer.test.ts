/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * Unit / integration tests for PhysicsStabilizer.
 *
 * Key regressions covered:
 *   B-05 — 0-substep frame must not freeze interpolated position
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { PhysicsStabilizer } from '../../../core/physics/PhysicsStabilizer';
import type { PhysicsState } from '../../../core/physics/PhysicsStabilizer';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Build a minimal PhysicsState at the given Y. */
function makeState(y: number, vy = 0): PhysicsState {
    return {
        position: { x: 0, y, z: 0 },
        velocity: { x: 0, y: vy, z: 0 },
        rotation: 0,
        isGrounded: y === 0,
    };
}

/**
 * Drive the stabilizer for `frames` render frames, each of `frameDt` seconds.
 * The physics callback moves Y by `velocityY` each fixed substep.
 * Returns the interpolated Y after the final frame.
 */
function runFrames(
    stabilizer: PhysicsStabilizer,
    frames: number,
    frameDt: number,
    velocityY: number
): number {
    let simY = 0;

    for (let f = 0; f < frames; f++) {
        stabilizer.update(frameDt, (dt: number) => {
            simY += velocityY * dt;
            stabilizer.setCurrentState(makeState(simY, velocityY));
        });
    }

    return stabilizer.getInterpolatedState()?.position.y ?? 0;
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

describe('PhysicsStabilizer', () => {
    let stabilizer: PhysicsStabilizer;
    const FIXED_STEP = 1 / 60; // 60 Hz

    beforeEach(() => {
        stabilizer = new PhysicsStabilizer({
            fixedTimeStep: FIXED_STEP,
            maxSubSteps: 10,
            interpolation: true,
        });
    });

    it('interpolates continuously between physics updates on a high-refresh display', () => {
        stabilizer.setCurrentState(makeState(1, 5));
        stabilizer.update(FIXED_STEP, () => stabilizer.setCurrentState(makeState(2, 5)));
        expect(stabilizer.getInterpolatedState()!.position.y).toBeCloseTo(1);
        const quarterStep = () => {
            throw new Error('Unexpected simulation tick');
        };
        stabilizer.update(FIXED_STEP / 4, quarterStep);
        expect(stabilizer.getInterpolatedState()!.position.y).toBeCloseTo(1.25);
        stabilizer.update(FIXED_STEP / 4, quarterStep);
        expect(stabilizer.getInterpolatedState()!.position.y).toBeCloseTo(1.5);
        stabilizer.update(FIXED_STEP / 2, () => stabilizer.setCurrentState(makeState(3, 5)));
        expect(stabilizer.getInterpolatedState()!.position.y).toBeCloseTo(2);
    });

    // -----------------------------------------------------------------------
    // Normal operation
    // -----------------------------------------------------------------------

    describe('Normal substep operation', () => {
        it('executes at least one substep per frame at 60 FPS', () => {
            let steps = 0;
            stabilizer.update(FIXED_STEP + 0.001, (_dt) => {
                steps++;
                stabilizer.setCurrentState(makeState(0));
            });
            expect(steps).toBeGreaterThanOrEqual(1);
        });

        it('interpolated Y matches physics Y when alpha ~ 1 (end of frame)', () => {
            // Full fixed-step frame — accumulator drains to ~0, alpha ~ 0
            // After the substep the interp position should be very close to currentState
            let physY = 0;
            stabilizer.update(FIXED_STEP, (dt) => {
                physY += 5 * dt; // constant velocity upward
                stabilizer.setCurrentState(makeState(physY, 5));
            });
            const interp = stabilizer.getInterpolatedState();
            expect(interp!.position.y).toBeCloseTo(physY, 2);
        });

        it('clamps NaN position to 0', () => {
            stabilizer.setCurrentState({
                position: { x: NaN, y: NaN, z: NaN },
                velocity: { x: 0, y: 0, z: 0 },
                rotation: 0,
                isGrounded: true,
            });
            const state = stabilizer.getInterpolatedState();
            expect(state!.position.y).toBe(0);
            expect(state!.position.x).toBe(0);
        });

        it('getMetrics returns correct updatesThisFrame count', () => {
            stabilizer.update(FIXED_STEP * 2.5, (_dt) => {
                stabilizer.setCurrentState(makeState(0));
            });
            const metrics = stabilizer.getMetrics();
            // 2.5 × fixedStep → 2 substeps (capped by maxSubSteps, accumulator carries 0.5)
            expect(metrics.updatesThisFrame).toBe(2);
        });
    });

    // -----------------------------------------------------------------------
    // Spiral-of-death guard
    // -----------------------------------------------------------------------

    describe('Spiral-of-death guard (maxSubSteps cap)', () => {
        it('never exceeds maxSubSteps per frame even with a huge delta', () => {
            let steps = 0;
            stabilizer.update(10.0, (_dt) => { // 10 s spike
                steps++;
                stabilizer.setCurrentState(makeState(0));
            });
            // DEFAULT maxSubSteps = 10
            expect(steps).toBeLessThanOrEqual(10);
        });
    });

    describe('Input and configuration validation', () => {
        it('ignores non-finite and negative frame deltas without poisoning later updates', () => {
            expect(stabilizer.update(Number.NaN, () => {
                throw new Error('Invalid delta must not advance physics');
            })).toBe(0);
            expect(stabilizer.update(Number.POSITIVE_INFINITY, () => {
                throw new Error('Invalid delta must not advance physics');
            })).toBe(0);
            expect(stabilizer.update(-FIXED_STEP, () => {
                throw new Error('Negative delta must not advance physics');
            })).toBe(0);

            let steps = 0;
            expect(stabilizer.update(FIXED_STEP, () => { steps++; })).toBe(1);
            expect(steps).toBe(1);
        });

        it('rejects invalid physics configuration at construction and update', () => {
            expect(() => new PhysicsStabilizer({ fixedTimeStep: 0 })).toThrow(RangeError);
            expect(() => new PhysicsStabilizer({ maxSubSteps: 1.5 })).toThrow(RangeError);
            expect(() => stabilizer.setConfig({ velocityClamp: Number.NaN })).toThrow(RangeError);
            expect(() => stabilizer.setConfig({ gravityScale: -1 })).toThrow(RangeError);
            expect(stabilizer.getConfig().velocityClamp).toBeGreaterThan(0);
        });

        it('sanitizes non-finite rotation in externally supplied state', () => {
            stabilizer.setCurrentState({
                position: { x: 0, y: 1, z: 0 },
                velocity: { x: 0, y: 0, z: 0 },
                rotation: Number.NaN,
                isGrounded: true,
            });
            expect(stabilizer.getInterpolatedState()?.rotation).toBe(0);
        });
    });

});