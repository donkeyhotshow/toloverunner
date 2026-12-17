/**
 * @license SPDX-License-Identifier: Apache-2.0
 */

import { StateCreator } from 'zustand';
import { GameState, SessionSlice } from './storeTypes';
import { GameStatus, GameMode, BiomeType } from '../types';
import { ProceduralSystem } from '../components/System/Procedural';
import { RUN_SPEED_BASE, GAMEPLAY_CONFIG, INITIAL_LIVES, STARTING_LANES, SPEED_BOOST_FACTOR } from '../constants';
import { unifiedAudio } from '../core/audio/UnifiedAudioManager';
import { debugLog } from '../utils/debug';
import { safeClamp, safeNumber } from '../utils/safeMath';
import { computeEffectiveSpeed } from './gameplay/speedActions';
import { dailyChallengeTracker } from '../core/endless/DailyChallengeTracker';
import { achievementTracker } from '../core/endless/AchievementTracker';
import { endlessPerformanceTracker } from '../core/endless/EndlessPerformanceTracker';

export const createSessionSlice: StateCreator<GameState, [], [], SessionSlice> = (set, get) => {
    const initialSeed = Math.random().toString(36).substring(2, 15);
    const procGen = new ProceduralSystem(initialSeed);

    return {
        score: 0,
        lives: INITIAL_LIVES,
        maxLives: INITIAL_LIVES,
        speed: RUN_SPEED_BASE,
        distance: 0,
        status: GameStatus.MENU,

        seed: initialSeed,
        procGen,
        biome: BiomeType.FALLOPIAN_TUBE,
        laneCount: STARTING_LANES,

        sessionStartTime: 0,
        previousBestRunDistance: 0,
        runGenes: 0,
        runRevives: 0,
        maxRevives: 1,
        timePlayed: 0,
        gameClock: 0,
        nearestEnemyDistance: 999,
        difficultyMultiplier: 1,
        perfectZoneTimer: 0,
        perfectZoneBonus: 0,
        comboEventTimer: 0,
        comboEventMultiplier: 1,

        // 🆕 TDI
        tdi: 0,
        visibleObstacles: 0,

        initGame: () => {
            get().loadData();
        },

        startGame: (mode = GameMode.CLASSIC_3KM) => {
            endlessPerformanceTracker.reset();
            debugLog("Starting countdown sequence...");
            void unifiedAudio.init().then(ready => { if (ready) unifiedAudio.restoreRunMix(); });
            // Use state callback so `maxLives` is read from the same snapshot as the write —
            // avoids stale value if a shop upgrade fires concurrently.
            set(s => ({
                status: GameStatus.COUNTDOWN,
                gameMode: mode,
                lives: s.maxLives,
                score: 0,
                distance: 0,
                runGenes: 0,
                runRevives: 0,
                combo: 0,
                comboTimer: 0,
                multiplier: 1,
                maxCombo: 0,
                shieldActive: false,
                shieldTimer: 0,
                magnetActive: false,
                magnetTimer: 0,
                speedBoostActive: false,
                speedBoostTimer: 0,
                nitroCooldownTimer: 0,
                isSpeedBoostActive: false,
                isImmortalityActive: false,
                isInvincible: false,
                invincibilityTimer: 0,
                deathTimer: 0,
                isDashing: false,
                dashCooldown: 0,
                perfectZoneTimer: 0,
                perfectZoneBonus: 0,
                comboEventTimer: 0,
                comboEventMultiplier: 1,
            }));
        },

        setGameMode: (mode: GameMode) => set({ gameMode: mode }),

        startGameplay: () => {
            if (get().status !== GameStatus.COUNTDOWN) return;
            debugLog("⭐ startGameplay() CALLED");
            get().clearPendingGameplayTimeouts?.();
            const newSeed = Math.random().toString(36).substring(2, 15);

            get().procGen.init(newSeed);
            get().procGen.setPowerupSpawnBonus(get().endlessUpgrades?.powerupSpawn ? get().endlessUpgrades.powerupSpawn * 0.005 : 0);

            // Use state callback so `maxLives` and `characterType` are read from the same
            // snapshot as the write — prevents stale values if a shop upgrade fires between
            // the countdown completion and the gameplay start in the same event loop turn.
            set(s => ({
                status: GameStatus.PLAYING,
                score: 0,
                lives: s.maxLives,
                speed: RUN_SPEED_BASE,
                baseSpeed: RUN_SPEED_BASE,   // reset progression speed
                slowEffects: [],              // clear all slow effects
                distance: 0,
                sessionStartTime: Date.now(),
                previousBestRunDistance: s.gameMode === GameMode.ENDLESS
                    ? (s.stats.endlessBestRunDistance ?? 0)
                    : (s.stats.classicBestRunDistance ?? s.stats.bestRunDistance),
                timePlayed: 0,
                gameClock: 0,
                seed: newSeed,
                localPlayerState: {
                    ...s.localPlayerState, characterType: s.characterType,
                    lane: 0, position: [0, 0, 0], velocity: [0, 0, 0],
                    isJumping: false, isDoubleJumping: false, isSliding: false, isGrounded: true,
                },
                runGenes: 0,
                runRevives: 0,
                maxCombo: 0,
                // Reset gameplay flags
                isImmortalityActive: false,
                isSpeedBoostActive: false,
                shieldActive: false,
                shieldTimer: 0,
                magnetActive: false,
                magnetTimer: 0,
                speedBoostActive: false,
                speedBoostTimer: 0,
                nitroCooldownTimer: 0,
                lastCollectTime: 0,
                lastGrazeTime: 0,
                lastDashTime: undefined,
                perfectTimingBonus: 0,
                perfectZoneTimer: 0,
                perfectZoneBonus: 0,
                comboEventTimer: 0,
                comboEventMultiplier: 1,
                combo: 0,
                multiplier: 1,
                dashCooldown: 0,
                isDashing: false,
                isInvincible: false,
                invincibilityTimer: 0,
                deathTimer: 0,          // Guard: prevent updateDeathTimer from triggering GAME_OVER on rapid restart
                nearestEnemyDistance: 999,
                // Reset combat/combo state
                momentum: 1.0,
                dashChainCount: 0,
                attackState: 'none',
                comboTimer: 0,
                attackTimer: 0,
                speedLinesActive: false,
                // Reset TDI
                tdi: 0,
                visibleObstacles: 0
            }));
        },

        resetGame: () => {
            get().clearPendingGameplayTimeouts?.();
            // Use state callback so `maxLives` is read from the same snapshot as the write.
            set(s => ({
                score: 0,
                lives: s.maxLives,
                distance: 0,
                status: GameStatus.MENU
            }));
        },

        restartGame: () => {
            get().startGame(get().gameMode);
        },

        revive: () => {
            const current = get();
            const usedRevives = current.runRevives ?? 0;
            const maxRevives = current.maxRevives ?? 1;
            // Fast pre-check to avoid entering set() unnecessarily.
            if (current.status !== GameStatus.GAME_OVER || current.gems < 1 || usedRevives >= maxRevives) return false;

            // Re-check inside set(s => ...) so a concurrent endGameSession() or another
            // revive() call in the same frame cannot double-spend the gem.
            let revived = false;
            set(s => {
                const safeUsedRevives = s.runRevives ?? 0;
                const safeMaxRevives = s.maxRevives ?? 1;
                if (s.status !== GameStatus.GAME_OVER || s.gems < 1 || safeUsedRevives >= safeMaxRevives) return {};
                revived = true;
                return {
                    status: GameStatus.PLAYING,
                    lives: 1,
                    gems: s.gems - 1,
                    runRevives: safeUsedRevives + 1,
                    // Use the timer system — NOT a raw setTimeout — so updateInvincibilityTimer
                    // doesn't immediately cancel it on the next frame (when invincibilityTimer=0).
                    isInvincible: true,
                    invincibilityTimer: 2.0,
                    // Ensure deathTimer is cleared so updateDeathTimer doesn't re-trigger GAME_OVER.
                    deathTimer: 0,
                };
            });
            // Persist the spend before the player can reload or close the tab.
            if (revived) {
                get().saveData(true);
                void unifiedAudio.init().then(ready => { if (ready) unifiedAudio.restoreRunMix(); });
            }
            return revived;
        },

        /**
         * Advance game distance by `delta` meters and progression by `dt` seconds.
         * Both values must come from the game loop — no internal performance.now() calls.
         * `dt` is the fixed timestep (1/60) or accumulated safeDelta for the sync interval.
         */
        increaseDistance: (delta, dt) => {
            const safeDelta = safeNumber(delta, 0);
            const safeDt = safeNumber(dt, 0);
            if (safeDelta <= 0) return;
            set((state) => {
                const timePlayed = state.timePlayed + safeDt;

                // SPERN RUNNER 2.2.0: Швидкість(t) = 12 м/с × (1 + 0.01 × t)
                // t = 0 -> 12, t = 60 -> 19.2, t = 120 -> 26.4
                const targetBaseSpeed = RUN_SPEED_BASE * (1 + 0.01 * timePlayed);

                // Smoothly lerp baseSpeed toward target (progression-only, no powerup modifiers)
                const newBaseSpeed = safeClamp(
                    state.baseSpeed + (targetBaseSpeed - state.baseSpeed) * 0.05,
                    GAMEPLAY_CONFIG.MIN_SPEED,
                    GAMEPLAY_CONFIG.MAX_SPEED,
                    state.baseSpeed
                );

                // SPERN RUNNER 2.2.0: x2 score multiplier after ~90 seconds
                const timeMultiplier = timePlayed >= 90 ? 2 : 1;
                const earnedPoints = safeDelta * timeMultiplier * (1 + state.endlessUpgrades.scoreMultiplier * 0.1);

                const progress = 1 - Math.exp(-Math.max(0, state.distance + safeDelta) / 9000);
                const expProgress = Math.pow(progress, 1.5);
                const obstacleCurve = Math.pow(progress, 2.0);
                const spawnRate = 1 + expProgress * 2.0;
                const obstacleDensity = 0.25 + (obstacleCurve * 0.55);
                const difficultyMultiplier = (spawnRate + obstacleDensity) / 2;

                return {
                    distance: safeClamp(state.distance + safeDelta, 0, Number.MAX_SAFE_INTEGER, state.distance),
                    score: safeClamp(state.score + Math.floor(earnedPoints * (state.comboEventTimer > 0 ? state.comboEventMultiplier : 1)), 0, GAMEPLAY_CONFIG.MAX_SCORE, state.score),
                    baseSpeed: newBaseSpeed,
                    // Recompute derived speed, preserving any active powerup modifiers
                    speed: computeEffectiveSpeed(newBaseSpeed, state.speedBoostActive, state.slowEffects, SPEED_BOOST_FACTOR + state.endlessUpgrades.nitroPower * 0.1),
                    timePlayed,
                    difficultyMultiplier
                };
            });
            // Distance advances progress only. Genes are awarded by actual collection.
            dailyChallengeTracker.record('distance', safeDelta);
            achievementTracker.record('distance', safeDelta);
        },

        setDistance: (dist) => set((s) => ({ distance: safeClamp(safeNumber(dist, 0), 0, Number.MAX_SAFE_INTEGER, s.distance) })),

        updateGameTimer: (dt) => {
            // All event durations use the deterministic game clock, never wall-clock timers.
            const safeDt = Math.max(0, safeNumber(dt, 0));
            set(s => {
                const nitroCooldownTimer = Math.max(0, s.nitroCooldownTimer - safeDt);
                const perfectZoneTimer = Math.max(0, s.perfectZoneTimer - safeDt);
                const comboEventTimer = Math.max(0, s.comboEventTimer - safeDt);
                return {
                    momentum: safeClamp(s.momentum - safeDt * 0.05, 0, 2.0, 1.0),
                    gameClock: s.gameClock + safeDt,
                    nitroCooldownTimer,
                    perfectZoneTimer,
                    perfectZoneBonus: perfectZoneTimer > 0 ? s.perfectZoneBonus : 0,
                    comboEventTimer,
                    comboEventMultiplier: comboEventTimer > 0 ? s.comboEventMultiplier : 1,
                };
            });
        },

        addScore: (amount) => set(s => {
            const eventMultiplier = s.comboEventTimer > 0 ? s.comboEventMultiplier : 1;
            return { score: safeClamp(s.score + safeNumber(amount, 0) * eventMultiplier, 0, GAMEPLAY_CONFIG.MAX_SCORE, s.score) };
        }),

        activatePerfectZone: (durationSeconds, intensity) => {
            const duration = Math.max(0, safeNumber(durationSeconds, 0));
            const safeIntensity = safeClamp(safeNumber(intensity, 0), 0, 1, 0);
            if (duration <= 0) return;
            set(s => ({ perfectZoneTimer: Math.max(s.perfectZoneTimer, duration), perfectZoneBonus: Math.max(s.perfectZoneBonus, 50 + Math.round(50 * safeIntensity)) }));
        },

        activateComboMultiplier: (durationSeconds, intensity) => {
            const duration = Math.max(0, safeNumber(durationSeconds, 0));
            const safeIntensity = safeClamp(safeNumber(intensity, 0), 0, 1, 0);
            if (duration <= 0) return;
            set(s => ({ comboEventTimer: Math.max(s.comboEventTimer, duration), comboEventMultiplier: Math.max(s.comboEventMultiplier, Math.min(2.5, 1.5 + safeIntensity)) }));
        },

        useLife: () => set(s => ({ lives: safeClamp(s.lives - 1, 0, s.maxLives, 0) })),

        setNearestEnemyDistance: (distance: number) => set({ nearestEnemyDistance: distance }),

        // 🆕 TDI Logic
        setVisibleObstacles: (n: number) => set({ visibleObstacles: n }),
        computeTDI: (fps: number) => set(state => {
            // Load factor depends on visible obstacles
            const loadFactor = Math.min(1, state.visibleObstacles / 20);
            
            // If FPS is dropping below target (e.g. 55), we artificially increase TDI 
            // to signal generators to back off.
            const perfFactor = fps < 55 ? 1.2 : 1.0;
            
            // Speed factor: faster speed = higher perceived density
            const speedFactor = Math.min(1.5, state.speed / RUN_SPEED_BASE);
            
            const newTdi = Math.min(1, loadFactor * perfFactor * speedFactor);
            return { tdi: newTdi };
        }),

        getDifficulty: () => {
            const state = get();
            const progress = 1 - Math.exp(-Math.max(0, state.distance) / 9000);
            const exponentialProgress = Math.pow(progress, 1.5);
            const obstacleDensityCurve = Math.pow(progress, 2.0);
            return {
                spawnRate: 1 + exponentialProgress * 2.0,
                virusSpeed: 1 + exponentialProgress * 0.5,
                coinRarity: Math.max(0.6, 1 - progress * 0.3),
                obstacleDensity: 0.25 + (obstacleDensityCurve * 0.55)
            };
        }
    };
};
