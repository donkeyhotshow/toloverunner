/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * PhysicsConfig - Centralized parameters for player movement and collision.
 *
 * SINGLE SOURCE OF TRUTH for all physics values (ADR-0001 / ARCHITECTURE.md).
 * MVP tuning: jump arc ~ADR-0002 (readable clear height), coyote/buffer forgiving.
 */

// ── Core jump / gravity scalars (used by PlayerPhysics.config) ────────────────
// Peak height ≈ force^2 / (2 * g * ascentMult). With g=38, force=18, ascentMult=1.15 ≈ ~3.7 units peak
// before model offset — enough to clear JUMP obstacles (~1.0) with margin for timing.
export const GRAVITY_Y = 38;
export const ASCENT_GRAVITY_MULTIPLIER = 1.15;
export const FALL_GRAVITY_MULTIPLIER = 2;
export const JUMP_FORCE_Y = 18;
export const DOUBLE_JUMP_FORCE = 16;
export const INPUT_BUFFER_SECONDS = 0.12;
export const COYOTE_TIME_SECONDS = 0.12;
export const APEX_HANG_SECONDS = 0.075;
export const APEX_HANG_VELOCITY = 2.4;
export const APEX_HANG_GRAVITY_MULTIPLIER = 0.24;
export const FAST_FALL_VELOCITY = -27;

export const PLAYER_PHYSICS = {
    SPRING_STIFFNESS: 280,
    SPRING_DAMPING: 18,

    LANE_LERP_FACTOR: 10.0,
    TILT_SMOOTHING: 16,

    MAX_TILT_RAD: 0.35,
    MAX_TILT_DEGREES: 20,

    HIT_DECAY_RATE: 2.5,
    HIT_KNOCKBACK_AMP: 1.4,
    FEAR_DISTANCE: 6,
    FEAR_JITTER: 0.035,

    DASH_DURATION: 5.5,
    DASH_INVINCIBILITY: 1.2,
    INVINCIBILITY_IFRAMES: 1.3,

    STORE_READ_INTERVAL: 0,
    ANTICIPATION_DURATION: 0.08,
    OVERSHOOT_DURATION: 0.12,
    OVERSHOOT_THRESHOLD: 0.08,
    SHADOW_MIN_SCALE: 0.35,
    SHADOW_HEIGHT_FACTOR: 0.25,
} as const;

export const COLLISION_CONFIG = {
    PLAYER_RADIUS: 0.28,
    OBSTACLE_RADIUS: 0.35,
    PICKUP_RADIUS: 1.35,
    GRAZE_RADIUS: 1.9,
    JUMP_CLEAR_HEIGHT: 1.15,

    OBSTACLE_JUMP_HEIGHT: 1.0,
    OBSTACLE_SLIDE_UNDER_HEIGHT: 1.0,
    OBSTACLE_DEPTH_Z: 0.6,
    OBSTACLE_SPECIAL_DEPTH_Z: 0.8,

    CULL_BEHIND: 30,
    CULL_AHEAD: -900,

    CCD_VELOCITY_THRESHOLD: 10,
    CCD_MAX_RAY_STEPS: 8,
} as const;

export const ADAPTIVE_PHYSICS_CONFIG = {
    TIMESTEP_LOW_FPS: 1 / 30,
    TIMESTEP_MEDIUM_FPS: 1 / 60,
    TIMESTEP_HIGH_FPS: 1 / 90,
    TIMESTEP_ULTRA_FPS: 1 / 120,

    CATCHUP_LAG_THRESHOLD_MS: 100,
    CATCHUP_MIN_MULTIPLIER: 1.5,
    CATCHUP_MAX_MULTIPLIER: 3.0,

    MAX_EXTRAPOLATION_ALPHA: 1.5,
    MAX_EXTRAPOLATION_PERCENT: 0.1,

    MIN_SUB_STEPS: 1,
    MAX_SUB_STEPS: 4,
    MAX_DELTA_TIME: 0.1,

    SMOOTH_TRANSITION_SPEED: 2.0,
} as const;
