/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * WorldLevelManager - Refactored with Hooks
 */

import React, { Suspense, useRef, useEffect } from 'react';
import { useStore } from '../../store';
import { GameMode, GameStatus, GameObject, ObjectType, WormTypes, BacteriumTypes, VirusTypes, ImmuneTypes, MembraneTypes } from '../../types';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { useIsPlaying } from '../../hooks/useIsPlaying';
import { DASH_DISTANCE_FACTOR, LANE_WIDTH, WIN_DISTANCE, SAFETY_CONFIG } from '../../constants';
import { safeDeltaTime, isValidNumber } from '../../utils/safeMath';
import { debugError, debugLog } from '../../utils/debug';
import { eventBus } from '../../utils/eventBus';
import { GameLoop } from '../../core/gameLoop';
import { EndlessRunDiagnostics } from '../../core/endless/EndlessRunDiagnostics';
import { dailyChallengeTracker } from '../../core/endless/DailyChallengeTracker';
import { achievementTracker } from '../../core/endless/AchievementTracker';

const ORIGIN_RESET_THRESHOLD = 5000;
const _GRID_SNAP = 1000; // Snap recycled positions to 0.001 precision (1/1000)

/** Pre-built Sets for O(1) type classification in the hot culling + sorting loop. */
const WORM_TYPE_SET_WLM   = new Set<string>(WormTypes);
const BACT_TYPE_SET_WLM   = new Set<string>(BacteriumTypes);
const VIRUS_TYPE_SET_WLM  = new Set<string>(VirusTypes);
const IMMUNE_TYPE_SET_WLM = new Set<string>(ImmuneTypes);
const MEMB_TYPE_SET_WLM   = new Set<string>(MembraneTypes);

import { InstancedLevelObjects } from './InstancedLevelObjects';
import { BioInfiniteTrack } from './BioInfiniteTrack';
import { ParallaxTunnel } from './ParallaxTunnel';
import { IntestinalScenery } from './IntestinalScenery';
import { WarningIndicator } from './WarningIndicator';


import { useChunkSystem } from './hooks/useChunkSystem';
import { useGamePhysics } from './hooks/useGamePhysics';
import { useTrackSystem } from './hooks/useTrackSystem';
import { gameObjectPool } from './SharedPool';
import FinishEgg from './FinishEgg';

import VirusObstacles from './VirusObstacle';
import { NewObstaclesRenderer } from './NewObstaclesRenderer';
import { BiologicEnemiesRenderer } from './BiologicEnemiesRenderer';
import { BiomeDecorRenderer } from './BiomeDecorRenderer';
import { getDynamicCullingManager } from '../../infrastructure/rendering/DynamicCullingManager';
import { reachesDistanceFinish } from '../../core/gameplay/runMode';
import { BioEventDirector } from '../../core/events/BioEventDirector';
import { retainFinalApproachPickups } from '../../core/gameplay/finalApproach';

export const WorldLevelManager: React.FC = React.memo(() => {
    const isPlaying = useIsPlaying();
    const clearFinishView = useStore(s => s.status === GameStatus.FINISHING || s.status === GameStatus.VICTORY);
    const laneCount = useStore(state => state.laneCount);
    const hasStarted = useStore(state => state.sessionStartTime !== 0 && state.status !== GameStatus.COUNTDOWN);
    const biome = useStore(state => state.biome);

    // Core Refs
    const totalDistanceRef = useRef(0);
    // Monotonic run distance is independent of floating-origin local coordinates.
    const bioEventDistanceRef = useRef(0);
    const visualDistanceRef = useRef(0);
    const objectsRef = useRef<GameObject[]>([]);
    const obstaclesRef = useRef<GameObject[]>([]);
    const specialObstaclesRef = useRef<GameObject[]>([]); // For Jump/Slide/Dodge
    const biologicEnemiesRef = useRef<GameObject[]>([]); // 🦠 NEW: For GDD v2.2.0 Enemies
    const pickupsRef = useRef<GameObject[]>([]);

    // State & Distance Tracking
    const accumulatedScoreDistance = useRef(0);
    const accumulatedScoreDt = useRef(0); // accumulated time for increaseDistance sync
    const lastLoggedDistanceRef = useRef(0);
    // Fixed-timestep game loop (replaces manual timerAccumulator + while-loop)
    const gameLoopRef = useRef(new GameLoop());
    const diagnosticsRef = useRef(new EndlessRunDiagnostics());
    const bioEventDirectorRef = useRef(new BioEventDirector());
    const lastDiagnosticDistanceRef = useRef(0);
    const diagnosticsFinishedRef = useRef(false);
    const finalApproachCleanedRef = useRef(false);

    // Hooks
    const trackSystem = useTrackSystem();
    const { updatePhysics } = useGamePhysics();
    const { checkChunkGeneration } = useChunkSystem(
        hasStarted,
        objectsRef,
        obstaclesRef,
        pickupsRef,
        totalDistanceRef
    );

    useEffect(() => {
        const award = (metric: 'slideKills' | 'combo', amount: number) => {
            const challengeReward = dailyChallengeTracker.record(metric, amount);
            const achievementReward = achievementTracker.record(metric, amount).rewardGenes;
            if (challengeReward + achievementReward > 0) useStore.getState().rewardGenes(challengeReward + achievementReward);
        };
        const offSlide = eventBus.on('player:slide-knockout', () => award('slideKills', 1));
        const offCombo = eventBus.on('combat:combo_milestone', ({ combo }) => award('combo', combo));
        const offDeath = eventBus.on('player:death', () => {
            if (diagnosticsFinishedRef.current) return;
            diagnosticsFinishedRef.current = true;
            const state = useStore.getState();
            diagnosticsRef.current.finish({ distance: state.distance, score: state.score, reason: 'game_over' });
        });
        return () => { offSlide(); offCombo(); offDeath(); };
    }, []);

    // Reset Track System on play
    useEffect(() => {
        if (hasStarted) {
            performance.mark('tolove:world-loop-ready');
            trackSystem.reset();
            totalDistanceRef.current = 0;
            bioEventDistanceRef.current = 0;
            visualDistanceRef.current = 0;
            accumulatedScoreDistance.current = 0;
            accumulatedScoreDt.current = 0;
            gameLoopRef.current.reset();
            const runSeed = useStore.getState().seed;
            diagnosticsRef.current.begin(runSeed);
            bioEventDirectorRef.current.reset(runSeed);
            lastDiagnosticDistanceRef.current = 0;
            diagnosticsFinishedRef.current = false;
            finalApproachCleanedRef.current = false;
        }
    }, [hasStarted, trackSystem]);

    useEffect(() => {
        return () => {
            objectsRef.current.forEach(obj => { if (obj.active) gameObjectPool.release(obj); });
            objectsRef.current = [];
            obstaclesRef.current = [];
            specialObstaclesRef.current = [];
            biologicEnemiesRef.current = [];
            pickupsRef.current = [];
        };
    }, []);

    // Main Game Loop
    useEffect(() => {
        if (!isPlaying) return;

        const callback = (delta: number) => {
            try {
                const safeDelta = safeDeltaTime(delta, SAFETY_CONFIG.MAX_DELTA_TIME, 0.001);
                // `speed` from the store already includes SPEED_BOOST_FACTOR via
                // computeEffectiveSpeed — do NOT multiply by boost again here.
                const state = useStore.getState();
                if (state.status !== GameStatus.PLAYING) return;
                if (state.lives <= 0) {
                    // Keep the impact effects visible, but do not move, earn points or
                    // collect items during the one-second transition to the result.
                    gameLoopRef.current.tick(safeDelta, state.updateDeathTimer);
                    return;
                }
                const currentSpeed = (state.speed || 30) * (state.isDashing ? DASH_DISTANCE_FACTOR : 1);
                const moveDist = currentSpeed * safeDelta;

                if (isValidNumber(moveDist) && moveDist > 0) {
                    totalDistanceRef.current += moveDist;
                    bioEventDistanceRef.current += moveDist;
                    visualDistanceRef.current += moveDist;
                    accumulatedScoreDistance.current += moveDist;
                    accumulatedScoreDt.current += safeDelta;
                }

                if (!isValidNumber(totalDistanceRef.current)) {
                    totalDistanceRef.current = 0;
                }

                // Entering the Classic finish corridor is a one-way cleanup boundary.
                // Release every active hazard/enemy from the shared pool before render
                // classification, physics and warning-indicator updates for this frame.
                const inClassicFinishCorridor =
                    state.gameMode === GameMode.CLASSIC_3KM &&
                    totalDistanceRef.current >= WIN_DISTANCE - 250;
                if (inClassicFinishCorridor && !finalApproachCleanedRef.current) {
                    objectsRef.current = retainFinalApproachPickups(
                        objectsRef.current,
                        object => gameObjectPool.release(object)
                    );
                    obstaclesRef.current.length = 0;
                    specialObstaclesRef.current.length = 0;
                    biologicEnemiesRef.current.length = 0;
                    finalApproachCleanedRef.current = true;
                    eventBus.emit('world:final-approach', { distance: totalDistanceRef.current });
                }

                // World flavor events are distance-driven and seeded; they never alter collision state.
                const bioWorldEvent = bioEventDirectorRef.current.update(bioEventDistanceRef.current);
                if (bioWorldEvent) eventBus.emit('bio:world-event', bioWorldEvent);

                // Floating origin reset: shift all Z coordinates to preserve float32 precision
                if (totalDistanceRef.current >= ORIGIN_RESET_THRESHOLD) {
                    const offset = ORIGIN_RESET_THRESHOLD;
                    totalDistanceRef.current -= offset;

                    // Shift all active objects' local Z back by offset
                    const allObjects = objectsRef.current;
                    for (let i = 0; i < allObjects.length; i++) {
                        const obj = allObjects[i];
                        if (obj && obj.active) {
                            obj.position[2] -= offset;
                        }
                    }

                    debugLog(`[FloatingOrigin] Reset at ${offset} units, shifted ${allObjects.length} objects`);
                    eventBus.emit('world:origin-reset', { offset });
                }

                // Use simulation time: R3F resets its render clock when switching
                // the frame loop between active rendering and pause.
                if (accumulatedScoreDt.current >= 0.2) {
                    useStore.getState().increaseDistance(
                        accumulatedScoreDistance.current,
                        accumulatedScoreDt.current
                    );
                    accumulatedScoreDistance.current = 0;
                    accumulatedScoreDt.current = 0;

                    eventBus.emit('world:speed-changed', { speed: currentSpeed });
                }

                // 2. Systems Update
                trackSystem.update(totalDistanceRef.current);

                // Fixed-timestep timer updates: all store timer decrements run at exactly
                // FIXED_DT (1/60 s) per tick regardless of render FPS.
                const store = useStore.getState();
                gameLoopRef.current.tick(safeDelta, (dt) => {
                    store.updateDashCooldown(dt);
                    store.updateShieldTimer(dt);
                    store.updateMagnetTimer(dt);
                    store.updateSpeedBoostTimer(dt);
                    store.updateInvincibilityTimer(dt);
                    store.updateDeathTimer(dt);
                    store.updateSlowEffects(dt);
                });

                // 3. Culling (High Frequency - Local)
                const objects = objectsRef.current;
                const totalDist = totalDistanceRef.current;
                
                // Smart Culling + LOD from DynamicCullingManager
                const cullingSettings = getDynamicCullingManager().getSettings();
                const cullBehind = cullingSettings.objectCullDistance || 30;
                // Ahead-of-camera objects still belong to the course. Render culling
                // may hide them but must not remove them before the player arrives.
                
                let writeIndex = 0;
                let obsWriteIndex = 0;
                let specialWriteIndex = 0;
                let bioWriteIndex = 0;
                let pickWriteIndex = 0;

                for (let i = 0, len = objects.length; i < len; i++) {
                    const obj = objects[i];
                    if (!obj || !obj.active) continue;

                    const worldZ = obj.position[2] + totalDist;
                    if (worldZ > cullBehind) {
                        obj.active = false;
                        gameObjectPool.release(obj);
                        continue;
                    }

                    if (writeIndex !== i) objects[writeIndex] = obj;
                    writeIndex++;

                    if (obj.type === ObjectType.OBSTACLE) {
                        obstaclesRef.current[obsWriteIndex++] = obj;
                    } else if (
                        obj.type === ObjectType.OBSTACLE_JUMP ||
                        obj.type === ObjectType.OBSTACLE_SLIDE ||
                        obj.type === ObjectType.OBSTACLE_DODGE ||
                        obj.type === ObjectType.BACTERIA_HAPPY
                    ) {
                        specialObstaclesRef.current[specialWriteIndex++] = obj;
                    } else if (
                        WORM_TYPE_SET_WLM.has(obj.type) ||
                        BACT_TYPE_SET_WLM.has(obj.type) ||
                        VIRUS_TYPE_SET_WLM.has(obj.type) ||
                        IMMUNE_TYPE_SET_WLM.has(obj.type) ||
                        MEMB_TYPE_SET_WLM.has(obj.type)
                    ) {
                        biologicEnemiesRef.current[bioWriteIndex++] = obj;
                    } else {
                        pickupsRef.current[pickWriteIndex++] = obj;
                    }
                }

                // Resize arrays
                if (objects.length !== writeIndex) objects.length = writeIndex;
                if (obstaclesRef.current.length !== obsWriteIndex) obstaclesRef.current.length = obsWriteIndex;
                if (specialObstaclesRef.current.length !== specialWriteIndex) specialObstaclesRef.current.length = specialWriteIndex;
                if (biologicEnemiesRef.current.length !== bioWriteIndex) biologicEnemiesRef.current.length = bioWriteIndex;
                if (pickupsRef.current.length !== pickWriteIndex) pickupsRef.current.length = pickWriteIndex;

                // 4. Chunk Generation Check
                checkChunkGeneration(totalDistanceRef.current);

                // 5. Physics & Collision
                updatePhysics(safeDelta, objects, totalDistanceRef, accumulatedScoreDistance, lastLoggedDistanceRef, state.isDashing);

                const diagnosticState = useStore.getState();
                if (diagnosticState.distance - lastDiagnosticDistanceRef.current >= 100) {
                    diagnosticsRef.current.record({
                        distance: diagnosticState.distance,
                        speed: currentSpeed,
                        activeObjects: objects.length,
                        fps: diagnosticState.metrics.fps,
                    });
                    lastDiagnosticDistanceRef.current = diagnosticState.distance;
                }

                // 6. Win Condition
                const alive = useStore.getState().lives > 0;
                const reachedClassicFinish = reachesDistanceFinish(state.gameMode, totalDistanceRef.current, WIN_DISTANCE);
                if (!alive || reachedClassicFinish) {
                    // The result includes the last partial scoring interval.
                    store.increaseDistance(accumulatedScoreDistance.current, accumulatedScoreDt.current);
                    accumulatedScoreDistance.current = 0;
                    accumulatedScoreDt.current = 0;
                    if (!diagnosticsFinishedRef.current) {
                        diagnosticsFinishedRef.current = true;
                        const finalState = useStore.getState();
                        diagnosticsRef.current.finish({ distance: finalState.distance, score: finalState.score, reason: alive ? 'classic_finish' : 'game_over' });
                    }
                    if (alive && reachedClassicFinish) {
                        store.rewardGenes(10);
                        store.setStatus(GameStatus.FINISHING);
                        // Save the finish even if the player closes the page during the shot.
                        const finished = useStore.getState();
                        finished.endGameSession(finished.score, Math.round(finished.timePlayed * 1000));
                    }
                }
            } catch (e) {
                debugError('WorldUpdate Error:', e);
            }
        };

        registerGameLoopCallback('worldUpdate', callback);
        return () => unregisterGameLoopCallback('worldUpdate', callback);
    }, [isPlaying, trackSystem, updatePhysics, checkChunkGeneration]);

    return (
        <group name="WorldLevel">
            {/* Rendering assets suspend independently; the simulation hooks above
                must commit immediately so the countdown and physics loop can advance. */}
            <Suspense fallback={null}><ParallaxTunnel distanceRef={visualDistanceRef} /></Suspense>
            <Suspense fallback={null}><IntestinalScenery distanceRef={visualDistanceRef} roadWidth={laneCount * LANE_WIDTH} /></Suspense>
            <Suspense fallback={null}><BioInfiniteTrack distanceRef={visualDistanceRef} width={laneCount * LANE_WIDTH} laneCount={laneCount} /></Suspense>

            {/* 🛡️ DECORATION (New Biome Decor) */}
            <Suspense fallback={null}><BiomeDecorRenderer biome={biome} totalDistanceRef={totalDistanceRef} /></Suspense>

            <group name="InteractiveTrackObjects" visible={!clearFinishView}>
                <Suspense fallback={null}><InstancedLevelObjects pickupsRef={pickupsRef} totalDistanceRef={totalDistanceRef} /></Suspense>
                <Suspense fallback={null}><VirusObstacles objectsRef={obstaclesRef} totalDistanceRef={totalDistanceRef} /></Suspense>
                <Suspense fallback={null}><NewObstaclesRenderer objectsRef={specialObstaclesRef} totalDistanceRef={totalDistanceRef} /></Suspense>
                <Suspense fallback={null}><BiologicEnemiesRenderer objectsRef={biologicEnemiesRef} totalDistanceRef={totalDistanceRef} /></Suspense>
                <Suspense fallback={null}><WarningIndicator objectsRef={obstaclesRef} totalDistanceRef={totalDistanceRef} /></Suspense>
            </group>

            <Suspense fallback={null}><FinishEgg distanceRef={visualDistanceRef} /></Suspense>
        </group>
    );
});

WorldLevelManager.displayName = 'WorldLevelManager';
export default WorldLevelManager;
