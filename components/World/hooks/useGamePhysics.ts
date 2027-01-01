import React, { useCallback, useMemo, useEffect, useRef } from 'react';
import { Vector3 } from 'three';
import PhysicsEngine from '../../../core/physics/PhysicsEngine';
import { activeHitProtection } from '../../../core/physics/runnerProtection';
import { canKnockOutWithSlide } from '../../../core/physics/slideKnockout';
import { getPhysicsStabilizer } from '../../../core/physics/PhysicsStabilizer';
import { useStore } from '../../../store';
import { SAFETY_CONFIG, PLAYER_PHYSICS, SHOP_BALANCE } from '../../../constants';
import { safeDeltaTime } from '../../../utils/safeMath';
import { validateLane } from '../../../utils/laneUtils';
import { GameObject, ObjectType, GameStatus, VirusTypes, WormTypes, BacteriumTypes, ImmuneTypes, MembraneTypes } from '../../../types';
import { gameObjectPool } from '../SharedPool';
// import { getPerformanceManager } from '../../../infrastructure/performance/PerformanceManager'; // Unused
import { eventBus } from '../../../utils/eventBus';
import { endlessPerformanceTracker } from '../../../core/endless/EndlessPerformanceTracker';

/** GDD: all VirusTypes are lethal obstacles. Pre-built Set for O(1) lookup in hot collision path. */
const VIRUS_TYPE_SET = new Set<string>(VirusTypes);
/** Pre-built Sets for non-pickup enemy types (used in magnet exclusion, fear mechanic, and collision routing). */
const WORM_TYPE_SET_GP      = new Set<string>(WormTypes);
const BACTERIUM_TYPE_SET_GP = new Set<string>(BacteriumTypes);
const IMMUNE_TYPE_SET_GP    = new Set<string>(ImmuneTypes);
const MEMBRANE_TYPE_SET_GP  = new Set<string>(MembraneTypes);

import { useCombatSystem } from '../../Gameplay/Combat/useCombatSystem';

export const useGamePhysics = () => {
    const physicsEngine = useMemo(() => new PhysicsEngine(), []);
    const touchedPickups = useMemo(() => new Set<GameObject>(), []);
    const touchedObstacles = useMemo(() => new Set<GameObject>(), []);
    const fatalWalls = useMemo(() => new Set<GameObject>(), []);
    const slideKnockouts = useMemo(() => new Set<GameObject>(), []);
    const touchedObjects = useMemo(() => [] as GameObject[], []);
    const combat = useCombatSystem(); // ⚔️ Combat System v2.4.0
    /** Tracks whether a dangerous enemy was already close last frame (prevents spamming player:fear). */
    const fearWasCloseRef = useRef(false);
    const checkedDistance = useRef(0);

    useEffect(() => {
        // Listen for jump input via eventBus (single event system — no window events)
        getPhysicsStabilizer().resetAccumulator();
        const handleJumpInput = (input: { fromSwipe: boolean } | void) => {
            physicsEngine.getPlayerPhysics().requestJump(input?.fromSwipe === true);
        };

        const handleStopJump = () => {
            physicsEngine.stopJump();
        };

        const unsubJump = eventBus.on('player:jump_input', handleJumpInput);
        const unsubStop = eventBus.on('player:stop_jump', handleStopJump);
        const unsubSlide = eventBus.on('player:slide_input', ({ pulse }) => physicsEngine.getPlayerPhysics().requestSlide(pulse));
        const unsubRelease = eventBus.on('player:stop_slide', () => physicsEngine.getPlayerPhysics().releaseSlide());
        const unsubClear = eventBus.on('player:clear_input', () => physicsEngine.getPlayerPhysics().clearInput());
        const unsubOrigin = eventBus.on('world:origin-reset', ({ offset }) => { checkedDistance.current -= offset; });
        const unsubRunStart = useStore.subscribe((state, previous) => {
            if (state.status !== GameStatus.PLAYING || previous.status === GameStatus.PLAYING || previous.status === GameStatus.PAUSED) return;
            checkedDistance.current = 0;
        });

        return () => {
            physicsEngine.dispose();
            unsubJump();
            unsubStop();
            unsubSlide();
            unsubRelease();
            unsubClear();
            unsubOrigin();
            unsubRunStart();
        };
    }, [physicsEngine]);

    const updatePhysics = useCallback((
        delta: number,
        objects: GameObject[],
        totalDistanceRef: React.MutableRefObject<number>,
        _accumulatedScoreDistance: React.MutableRefObject<number>,
        lastLoggedDistanceRef: React.MutableRefObject<number>,
        isDashing: boolean
    ) => {
        // ... (existing collecting timers logic)
        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            if (!obj || !obj.active) continue;
            if (obj.collecting !== undefined && obj.collecting > 0) {
                obj.collecting -= delta;
                if (obj.collecting <= 0) {
                    obj.active = false;
                    gameObjectPool.release(obj);
                    continue;
                }
            }
        }

        const store = useStore.getState();
        const pState = store.localPlayerState;

        if (!pState) return;

        const playerPhysics = physicsEngine.getPlayerPhysics();
        playerPhysics.targetLane = validateLane(pState.lane || 0);

        const stabilizer = getPhysicsStabilizer();
        touchedPickups.clear();
        touchedObstacles.clear();
        fatalWalls.clear();
        slideKnockouts.clear();
        touchedObjects.length = 0;

        const safeDelta = safeDeltaTime(delta, SAFETY_CONFIG.MAX_DELTA_TIME, 0.001);
        if (safeDelta > 0.001) {
            const endDistance = totalDistanceRef.current;
            const startDistance = checkedDistance.current;
            stabilizer.update(safeDelta, (dt, index, count) => {
                // Include distance accumulated on 120 Hz render frames without a physics tick.
                const currentPhysicsDist = index + 1 === count ? endDistance
                    : startDistance + (endDistance - startDistance) * (index + 1) / count;
                const stepMoveDist = currentPhysicsDist - checkedDistance.current;
                checkedDistance.current = currentPhysicsDist;

                const p = physicsEngine.getPlayerPhysics();
                const playerPos: [number, number, number] = [p.position.x, p.position.y, 0]; // Player relative Z is 0

                // ⚔️ COMBAT CHECK: Check attacks BEFORE regular collisions
                if (combat.isAttacking()) {
                    for (let i = 0; i < objects.length; i++) {
                        const obj = objects[i];
                        if (!obj || !obj.active || obj.collecting) continue;

                        // Calculate object relative Z for combat check
                        const objRelZ = obj.position[2] + currentPhysicsDist;

                        if (combat.checkAttackHit(playerPos, obj, objRelZ)) {
                            const destroyed = combat.destroyEnemy(obj);
                            if (destroyed) {
                                // Visual burst for combat kill
                                eventBus.emit('particle:burst', {
                                        position: [obj.position[0], obj.position[1], objRelZ],
                                        color: '#FFFFFF',
                                        type: 'combat-kill',
                                        count: 30
                                    });
                                continue;
                            }
                        }
                    }
                }

                // Update combo timers and game clock — fixed dt ensures determinism
                store.updateCombo(dt);
                store.updateGameTimer(dt);

                const collision = physicsEngine.update(
                    dt,
                    objects, // Raw array (CollisionSystem now handles filtering)
                    currentPhysicsDist,
                    stepMoveDist,
                    true,
                    isDashing
                );

                stabilizer.setCurrentState({
                    position: { x: p.position.x, y: p.position.y, z: p.position.z },
                    velocity: { x: p.velocity.x, y: p.velocity.y, z: p.velocity.z },
                    rotation: 0,
                    isGrounded: p.isGrounded
                });

                // 📊 Stability Metrics (throttled by distance)
                if (Math.abs(currentPhysicsDist - lastLoggedDistanceRef.current) >= 100) { 
                   lastLoggedDistanceRef.current = currentPhysicsDist;
                }

                collision?.pickupObjects?.forEach(obj => touchedPickups.add(obj));
                const obstacle = collision?.obstacleObject;
                if (obstacle && !touchedObstacles.has(obstacle)) {
                    touchedObstacles.add(obstacle);
                    if (collision.wallContact === 'front') fatalWalls.add(obstacle);
                    if (canKnockOutWithSlide(obstacle.type, p.isSliding, p.isGrounded)) {
                        slideKnockouts.add(obstacle);
                    }
                }
                if (collision?.graze && !collision.obstacleObject) store.graze();

                // Trampoline and jump-over results come with hit=false, so handle them here,
                // inside the substep, rather than after it from lastCollision.
                // GDD ObstacleType.TRAMPOLINE: WormType contact from above → bounce + BOING!
                const worm = collision?.trampolineObject;
                if (worm) {
                    worm.bounced = true; // otherwise the rising player is hit on the next step
                    p.velocity.y = Math.max(p.velocity.y, p.config.jumpForce * 1.3);
                    p.isGrounded = false;
                    p.isJumping = true;
                    p.jumpsRemaining = 2; // Restore both jumps
                    eventBus.emit('player:jump', undefined);
                    store.bacteriaJumpBonus();
                }

                const cleared = collision?.jumpedOverObject;
                if (cleared && !cleared.jumpBonusGiven) {
                    cleared.jumpBonusGiven = true;
                    endlessPerformanceTracker.recordObstaclePassed(true, cleared.id);
                    store.bacteriaJumpBonus();
                }

                // 2. Magnetic Pull Physics
                if (store.magnetActive) {
                    const magnetRadius = 15 + Math.max(0, Math.min(SHOP_BALANCE.maxMagnetLevel, store.magnetLevel)) * SHOP_BALANCE.magnetRadiusPerLevel + store.endlessUpgrades.geneMagnet * 1.5;
                    const pullStrength = 50;
                    const px = p.position.x;
                    const py = p.position.y;

                    for (let i = 0; i < objects.length; i++) {
                        const obj = objects[i];
                        if (!obj || !obj.active) continue;

                        const isHarmful =
                            obj.type === ObjectType.OBSTACLE ||
                            obj.type === ObjectType.OBSTACLE_JUMP ||
                            obj.type === ObjectType.OBSTACLE_SLIDE ||
                            obj.type === ObjectType.OBSTACLE_DODGE ||
                            // GDD: all biological enemy families should NOT be pulled toward player
                            VIRUS_TYPE_SET.has(obj.type) ||
                            WORM_TYPE_SET_GP.has(obj.type) ||
                            BACTERIUM_TYPE_SET_GP.has(obj.type) ||
                            IMMUNE_TYPE_SET_GP.has(obj.type) ||
                            MEMBRANE_TYPE_SET_GP.has(obj.type);
                        if (isHarmful) continue;

                        const ox = obj.position[0];
                        const oy = obj.position[1];
                        const oz = obj.position[2] + currentPhysicsDist;

                        const dx = px - ox;
                        const dy = py - oy;
                        const dz = 0 - oz;
                        const distSq = dx * dx + dy * dy + dz * dz;

                        if (distSq < magnetRadius * magnetRadius) {
                            const dist = Math.sqrt(distSq);
                            const proximity = Math.max(0, 1.0 - dist / magnetRadius);
                            // Exponential damping avoids overshoot at high speed. The
                            // small sine lift makes pickups follow a shallow arc into
                            // the runner instead of sliding flat along the road.
                            const pull = Math.min(0.92, 1 - Math.exp(-pullStrength * proximity * dt));
                            const arcHeight = Math.sin(proximity * Math.PI) * 0.42;
                            obj.position[0] += dx * pull;
                            obj.position[1] += (py + arcHeight - oy) * pull;
                            obj.position[2] += dz * pull;
                        }
                    }
                }
            });
        }

        const finalPlayer = physicsEngine.getPlayerPhysics();
        const pos = finalPlayer.position;
        const vel = finalPlayer.velocity;

        // B-01: Write the real physics position.y to the store so UI, fear mechanic,
        // and any future network layer all see the correct in-air Y.
        // The old "FORCE Y=0.5" comment was a workaround for a rendering bug that no
        // longer exists — PlayerController reads interpolated Y from PhysicsStabilizer
        // directly, so the store value is the authoritative source for non-render systems.
        store.setLocalPlayerState({
            position: [pos.x, pos.y, pos.z],
            velocity: [vel.x, vel.y, vel.z],
            isJumping: finalPlayer.isJumping,
            isDoubleJumping: finalPlayer.isDoubleJumping,
            isSliding: finalPlayer.isSliding,
            isGrounded: finalPlayer.isGrounded
        });

        // Decay momentum/timers — gameClock updated inside the fixed-step callback above

        // Count each obstacle once after it safely crosses the player plane.
        // Collisions and successful jump/slide clears are recorded at their resolution sites.
        for (const obj of objects) {
            if (!obj || !obj.active) continue;
            const isHazard = obj.type === ObjectType.OBSTACLE ||
                obj.type === ObjectType.OBSTACLE_JUMP || obj.type === ObjectType.OBSTACLE_SLIDE ||
                obj.type === ObjectType.OBSTACLE_DODGE || VIRUS_TYPE_SET.has(obj.type) ||
                WORM_TYPE_SET_GP.has(obj.type) || BACTERIUM_TYPE_SET_GP.has(obj.type) ||
                IMMUNE_TYPE_SET_GP.has(obj.type) || MEMBRANE_TYPE_SET_GP.has(obj.type);
            if (isHazard && obj.position[2] + totalDistanceRef.current >= 1.5) {
                endlessPerformanceTracker.recordObstaclePassed(false, obj.id);
            }
        }

        // 🔍 FEAR MECHANIC: Find nearest obstacle in current lane
        let nearestDist = 999;
        const px = pos.x;

        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            if (!obj || !obj.active) continue;

            // Use the same pre-built Sets as isObstacleType to guarantee fear is triggered
            // for every enemy family (including membrane variants added in the future).
            const isHarmful =
                obj.type === ObjectType.OBSTACLE ||
                obj.type === ObjectType.OBSTACLE_JUMP ||
                obj.type === ObjectType.OBSTACLE_SLIDE ||
                obj.type === ObjectType.OBSTACLE_DODGE ||
                VIRUS_TYPE_SET.has(obj.type) ||
                WORM_TYPE_SET_GP.has(obj.type) ||
                BACTERIUM_TYPE_SET_GP.has(obj.type) ||
                IMMUNE_TYPE_SET_GP.has(obj.type) ||
                MEMBRANE_TYPE_SET_GP.has(obj.type);

            if (isHarmful) {
                // const objZ = obj.position[2] + totalDistanceRef.current; // Unused

                // const relativeZ = objZ - 0; // Unused

                // In this engine, player is at Z=0 and objects move towards Z positive.
                // Actually obj.position[2] is distance from spawn, totalDistanceRef.current is how far map moved.
                const realObjZ = obj.position[2] + totalDistanceRef.current;

                if (realObjZ < 0 && realObjZ > -15) {
                    const ox = obj.position[0];
                    const dx = Math.abs(px - ox);
                    if (dx < 1.5) {
                        if (-realObjZ < nearestDist) nearestDist = -realObjZ;
                    }
                }
            }
        }
        store.setNearestEnemyDistance(nearestDist);

        // GDD: emit player:fear on rising edge when a lethal enemy enters FEAR_DISTANCE (rate-limited)
        const enemyIsClose = nearestDist < PLAYER_PHYSICS.FEAR_DISTANCE;
        if (enemyIsClose && !fearWasCloseRef.current) {
            eventBus.emit('player:fear', undefined);
        }
        fearWasCloseRef.current = enemyIsClose;

        // Handle Collisions
        for (const obj of touchedPickups) touchedObjects.push(obj);
        for (const obj of touchedObstacles) {
            if (!touchedPickups.has(obj)) touchedObjects.push(obj);
        }
        for (const obj of touchedObjects) {
            if (useStore.getState().lives <= 0) break;
            if (!obj.active || obj.collecting) continue;
            const isObstacleType = touchedObstacles.has(obj);

            if (isObstacleType) {
                if (slideKnockouts?.has(obj)) {
                    endlessPerformanceTracker.recordObstaclePassed(true, obj.id);
                    const [x, y, z] = obj.position;
                    const points = 50;
                    store.incrementCombo();
                    store.addScore(points);
                    store.rewardGenes(2);
                    const direction = x === 0 ? (pos.x <= 0 ? 1 : -1) : Math.sign(x);
                    eventBus.emit('player:slide-knockout', { position: [x, y, z + totalDistanceRef.current], direction, points });
                    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
                        eventBus.emit('system:screen-shake', { intensity: .16, duration: .067 });
                        eventBus.emit('system:hit-stop', { duration: .052, scale: .16 });
                    }
                    eventBus.emit('particle:burst', { position: [x, y, z + totalDistanceRef.current], color: '#ffce75', type: 'combat-kill', count: 15 });
                    gameObjectPool.release(obj);
                    continue;
                }
                const protection = useStore.getState();
                const fatalWall = fatalWalls?.has(obj) === true;
                const isVirusHit = VIRUS_TYPE_SET.has(obj.type);
                const willTakeDamage = fatalWall || isVirusHit ||
                    (!activeHitProtection(obj.type, protection) && protection.lives > 0 && !protection.shieldActive);

                // Всегда убираем препятствие при столкновении
                obj.active = false;

                if (obj.type === ObjectType.IMMUNE_PATROL && !willTakeDamage) {
                    // Імунна клітина сповільнює, навіть якщо урон не проходит
                    store.slowDown(0.5, 3000);
                }

                // Логика урона и статов остаётся в store
                store.takeDamage(fatalWall ? { type: obj.type, fatal: true, id: obj.id } : obj);

                if (willTakeDamage) {
                    // Тяжёлый удар: отбрасывание, тряска, красные частицы и звук врага
                    const recoilDir = new Vector3(
                        (pos.x > obj.position[0] ? 1 : -1) * 20,
                        25,
                        -30
                    );
                    finalPlayer.applyRecoil(recoilDir);

                    eventBus.emit('system:screen-shake', { intensity: 0.3, duration: 0.3 });

                    eventBus.emit('system:play-sound', { sound: 'enemy-hit', volume: 0.8 });

                    eventBus.emit('player:hit-vfx', { position: [pos.x, pos.y, pos.z] });

                    eventBus.emit('particle:burst', {
                            position: [obj.position[0], obj.position[1], obj.position[2] + totalDistanceRef.current],
                            color: '#FF4444',
                            type: 'hit',
                            count: 40
                        });
                } else {
                    // Блок щитом/бессмертием: мягкий эффект без удара по игроку
                    eventBus.emit('particle:burst', {
                            position: [obj.position[0], obj.position[1], obj.position[2] + totalDistanceRef.current],
                            color: '#66CCFF',
                            type: 'powerup',
                            count: 20
                        });
                    eventBus.emit('system:play-sound', { sound: 'shield', volume: 0.9 });
                }
                gameObjectPool.release(obj);
            } else {
                // 🎯 SPEC: Don't release immediately, start suck-in
                obj.collecting = 0.35;

                const isValuable = (obj.type === ObjectType.GENE || obj.type === ObjectType.DNA_HELIX);
                eventBus.emit('particle:burst', {
                        position: [obj.position[0], obj.position[1], obj.position[2] + totalDistanceRef.current],
                        color: isValuable ? '#00FFFF' : '#FFD700',
                        type: 'powerup',
                        count: isValuable ? 20 : obj.type === ObjectType.COIN ? 0 : 10
                    });

                // Batch all collection events
                if (isValuable) {
                    store.collectGene();
                    eventBus.emit('system:play-sound', { sound: 'gene-collect', volume: 0.7 });
                    eventBus.emit('ui:hud-pulse', { element: 'score', intensity: 1.3 });
                } else if (obj.type === ObjectType.COIN) {
                    store.collectCoin(5); // GDD v2.2.0: 5 points per coin
                    eventBus.emit('ui:hud-pulse', { element: 'score', intensity: 1.2 });
                    // ✨ Visual Feedback: Turquoise Burst for Rings
                    eventBus.emit('particle:burst', {
                            position: [obj.position[0], obj.position[1], obj.position[2] + totalDistanceRef.current],
                            color: '#40E0D0',
                            type: 'powerup',
                            count: 4
                        });
                    eventBus.emit('particle:burst', {
                        position: [obj.position[0], obj.position[1] + 0.16, obj.position[2] + totalDistanceRef.current],
                        color: '#FFF4B2',
                        type: 'collect-flash',
                        count: 1
                    });
                } else if (obj.type === ObjectType.SHIELD) {
                    store.activateShield();
                    eventBus.emit('system:play-sound', { sound: 'powerup-collect', volume: 0.7 });
                } else if (obj.type === ObjectType.SPEED_BOOST) {
                    if (store.activateNitroPickup()) {
                        eventBus.emit('system:play-sound', { sound: 'powerup-collect', volume: 0.7 });
                    }
                } else if (obj.type === ObjectType.MAGNET) {
                    store.activateMagnet();
                    eventBus.emit('system:play-sound', { sound: 'powerup-collect', volume: 0.7 });
                }

                eventBus.emit('player:collect-strong', { position: [pos.x, pos.y, pos.z] });
            }
        }
    }, [
        physicsEngine,
        touchedPickups,
        touchedObstacles,
        fatalWalls,
        slideKnockouts,
        touchedObjects,
        combat.isAttacking,
        combat.checkAttackHit,
        combat.destroyEnemy,
    ]);

    return {
        physicsEngine,
        updatePhysics
    };
};
