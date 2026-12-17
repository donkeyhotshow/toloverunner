/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * Damage, death, invincibility, and dash actions extracted from gameplaySlice.
 * Receives `set`/`get` from the parent slice creator — external API unchanged.
 */

import { StateCreator } from 'zustand';
import { GameState } from '../storeTypes';
import { GameStatus, VirusTypes } from '../../types';
import { PLAYER_PHYSICS } from '../../constants/physicsConfig';
import { DASH_RECHARGE_SECONDS, GAMEPLAY_CONFIG } from '../../constants';
import { eventBus } from '../../utils/eventBus';
import { safeClamp } from '../../utils/safeMath';
import { activeHitProtection } from '../../core/physics/runnerProtection';
import { endlessPerformanceTracker } from '../../core/endless/EndlessPerformanceTracker';

type Set = Parameters<StateCreator<GameState>>[0];
type Get = Parameters<StateCreator<GameState>>[1];

/** GDD: all VirusTypes cause instant death and bypass MEMBRANE_SHIELD. */
const VIRUS_TYPE_SET = new Set<string | number>(VirusTypes);

const DASH_COOLDOWN = DASH_RECHARGE_SECONDS;
const DASH_CHAIN_WINDOW = DASH_COOLDOWN + 1.5;

function dashProtects(cooldown: number) {
    return cooldown > DASH_COOLDOWN - PLAYER_PHYSICS.DASH_INVINCIBILITY;
}

export function createDamageActions(set: Set, get: Get) {
    return {
        takeDamage: (obj?: { type?: string | number; fatal?: boolean; id?: string }) => {
            const protection = get();
            const { shieldActive } = protection;

            // GDD: Viruses bypass shield — instant death
            const ignoresShield = obj?.fatal === true || (!!obj?.type && VIRUS_TYPE_SET.has(obj.type));

            if (shieldActive && !ignoresShield) {
                // Use state callback so speedBoostActive is read from the same snapshot
                // as the write — concurrent updateSpeedBoostTimer() could change it.
                set(s => ({
                    shieldActive: false,
                    shieldTimer: 0,
                    isImmortalityActive: s.speedBoostActive,
                }));
                eventBus.emit('player:membrane_pop', undefined as void);
                eventBus.emit('system:play-sound', { sound: 'membrane_pop', volume: 0.8 });
                return;
            }

            if (!ignoresShield && activeHitProtection(obj?.type, protection)) return;

            // Capture outcome flags for post-set side-effects — keeps the updater pure.
            // A sentinel of -1 means the updater bailed out (lives was already 0).
            let hitLives = -1;
            let willDie = false;

            // finalLives and maxLives are computed INSIDE set(s => ...) from the same
            // snapshot to prevent a double-damage race when two collisions fire in the
            // same render frame (both would see the pre-damage `lives` value otherwise).
            set(s => {
                if (s.lives <= 0) return {};
                const finalLives = ignoresShield ? 0 : Math.max(0, s.lives - 1);
                const dying = finalLives <= 0;

                // Capture for post-set emission (no side-effects inside updater).
                hitLives = finalLives;
                willDie = dying;

                return {
                    lives: safeClamp(finalLives, 0, s.maxLives, 0),
                    combo: 0,
                    multiplier: 1,
                    speed: safeClamp(
                        Math.max(GAMEPLAY_CONFIG.MIN_SPEED, s.speed * 0.75),
                        GAMEPLAY_CONFIG.MIN_SPEED,
                        GAMEPLAY_CONFIG.MAX_SPEED,
                        GAMEPLAY_CONFIG.MIN_SPEED
                    ),
                    // Invincibility frames only when the player survives the hit
                    isInvincible: !dying,
                    invincibilityTimer: dying ? 0 : 2.5,
                    nearestEnemyDistance: 999,
                    ...(dying ? { deathTimer: 1.0 } : {}),
                };
            });

            // Guard: updater returned {} because lives was already 0 — no events to fire.
            if (hitLives < 0) return;

            endlessPerformanceTracker.recordObstacleHit(obj?.id);
            eventBus.emit('player:hit', { lives: hitLives, damage: 1 });
            if (willDie) {
                eventBus.emit('player:death', { score: get().score, distance: get().distance });
            }
        },

        jump: (fromSwipe = false) => {
            eventBus.emit('player:jump_input', { fromSwipe });
        },

        stopJump: () => {
            eventBus.emit('player:stop_jump', undefined);
        },

        dash: () => {
            const state = get();
            if (state.status === GameStatus.PLAYING && state.dashCooldown <= 0 && !state.isDashing) {
                // Use gameClock (seconds) instead of performance.now() — deterministic
                const gameClock = state.gameClock;
                let newChain = 1;
                // The combo window must outlast the cooldown, or it is impossible to chain.
                if (state.lastDashTime !== undefined && gameClock - state.lastDashTime < DASH_CHAIN_WINDOW) {
                    newChain = (state.dashChainCount || 0) + 1;
                }

                set({
                    isDashing: true,
                    isInvincible: true,
                    dashCooldown: DASH_COOLDOWN,
                    lastDashTime: gameClock,
                    dashChainCount: newChain
                });

                eventBus.emit('player:dash', { chain: newChain });
                if (typeof window !== 'undefined' && !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
                    eventBus.emit('system:screen-shake', { intensity: .12, duration: .065 });
                    eventBus.emit('system:hit-stop', { duration: .04, scale: .4 });
                    eventBus.emit('particle:burst', {
                        position: [...state.localPlayerState.position], count: 9, color: '#FFE572', type: 'powerup',
                    });
                }
                if (newChain > 1) {
                    eventBus.emit('player:dash-chain', undefined);
                }

            }
        },

        updateDashCooldown: (delta: number) => {
            if (get().dashCooldown <= 0) return;
            set(state => {
                const remaining = Math.max(0, state.dashCooldown - delta);
                return {
                    dashCooldown: remaining,
                    isDashing: remaining > DASH_COOLDOWN - PLAYER_PHYSICS.DASH_DURATION,
                };
            });
        },

        updateInvincibilityTimer: (delta: number) => {
            const { invincibilityTimer, isInvincible } = get();
            if (invincibilityTimer <= 0 && !isInvincible) return;
            // Compute newTimer inside set(s => ...) so a concurrent revive() that sets
            // invincibilityTimer:2.0 cannot be overwritten by a stale pre-computed value.
            set(s => {
                if (s.invincibilityTimer <= 0 && !s.isInvincible) return {};
                const newTimer = Math.max(0, s.invincibilityTimer - delta);
                return {
                    invincibilityTimer: newTimer,
                    isInvincible: newTimer > 0 || dashProtects(s.dashCooldown),
                };
            });
        },

        updateDeathTimer: (delta: number) => {
            const { deathTimer } = get();
            if (deathTimer <= 0) return;
            // Atomic: merge the timer decrement and the status transition into one set(s => ...)
            // so (a) we never have an intermediate frame where deathTimer=0 but status=PLAYING,
            // and (b) a concurrent revive() that resets deathTimer:0 is not overwritten.
            set(s => {
                if (s.deathTimer <= 0) return {};
                const newTimer = Math.max(0, s.deathTimer - delta);
                return newTimer === 0
                    ? { deathTimer: 0, status: GameStatus.GAME_OVER }
                    : { deathTimer: newTimer };
            });
        },
    };
}
