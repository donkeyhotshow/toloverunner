import { WEAK_BACTERIUM } from './slideKnockout';
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CollisionSystem - REFINED CCD VERSION
 * Solves "Ghost Hits" and "Pass Through" bugs using Sweep logic.
 */

import { GameObject, ObjectType, WormTypes, BacteriumTypes, VirusTypes, ImmuneTypes, MembraneTypes } from '../../types';

import { RUNNER_HAZARDS, SLIDING_RUNNER_HEIGHT } from './runnerHazards';
import { COLLISION_CONFIG } from '../../constants/physicsConfig';

/** Module-level Sets for O(1) type lookups in hot collision path (GDD alignment) */
const WORM_TYPE_SET = new Set<string>([...WormTypes]);
const BACTERIUM_TYPE_SET = new Set<string>([...BacteriumTypes]);
const VIRUS_COL_SET = new Set<string>([...VirusTypes]);
const IMMUNE_TYPE_SET = new Set<string>([...ImmuneTypes]);
const MEMBRANE_TYPE_SET = new Set<string>([...MembraneTypes]);

/** Y above which player bounces off worm (trampoline zone) instead of taking a hit */
const TRAMPOLINE_MIN_Y = 0.3;

// CCD is synchronous and non-reentrant. Reuse per-substep results and pickup
// membership storage; only the public result returned to the caller is allocated.
const CCD_SCRATCH_RESULTS: CollisionResult[] = Array.from(
    { length: 32 },
    () => ({
        hit: false,
        graze: false,
        object: null,
        jumpedOverObject: null,
        trampolineObject: null,
        pickupObjects: []
    })
);
const CCD_PICKUP_SET = new Set<GameObject>();

export interface CollisionResult {
    hit: boolean;
    graze: boolean;
    object: GameObject | null;
    pickupObjects?: GameObject[];
    obstacleObject?: GameObject | null;
    wallContact?: 'front' | 'edge';
    jumpedOverObject?: GameObject | null;
    /** GDD: WormType (TRAMPOLINE) that the player landed on top of — triggers bounce. */
    trampolineObject?: GameObject | null;
}

export class CollisionSystem {
    // 🎯 REFINED HITBOXES - Per-type and config-driven
    private static readonly PLAYER_RADIUS = COLLISION_CONFIG.PLAYER_RADIUS;
    private static readonly OBSTACLE_RADIUS = COLLISION_CONFIG.OBSTACLE_RADIUS;
    private static readonly PICKUP_RADIUS = COLLISION_CONFIG.PICKUP_RADIUS;
    private static readonly GRAZE_RADIUS = COLLISION_CONFIG.GRAZE_RADIUS;
    private static readonly JUMP_CLEAR_HEIGHT = COLLISION_CONFIG.JUMP_CLEAR_HEIGHT;
    private static readonly OBSTACLE_JUMP_HEIGHT = COLLISION_CONFIG.OBSTACLE_JUMP_HEIGHT;
    private static readonly OBSTACLE_DEPTH_Z: number = COLLISION_CONFIG.OBSTACLE_DEPTH_Z as number;
    private static readonly OBSTACLE_SPECIAL_DEPTH_Z: number = COLLISION_CONFIG.OBSTACLE_SPECIAL_DEPTH_Z as number;

    /**
     * ПРОСУНУТА CCD (Continuous Collision Detection)
     * Використовує raycast/sweep test для швидких об'єктів
     * Мінімальна швидкість для активації CCD: 10 одиниць/секунду
     */
    private static readonly CCD_VELOCITY_THRESHOLD = 10;
    // Adaptive: steps = ceil(travelDistance / (playerRadius * 0.5)), capped here
    private static readonly MAX_RAY_STEPS = 32;
    private static readonly shared = new CollisionSystem();

    /**
     * Raycast CCD для швидких об'єктів
     * Перевіряє зіткнення на всьому шляху руху
     */
    private static checkRayCCD(
        startX: number,
        startY: number,
        endX: number,
        endY: number,
        objX: number,
        objY: number,
        objRadiusX: number,
        objRadiusY: number,
        playerRadius: number
    ): boolean {
        const dx = endX - startX;
        const dy = endY - startY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < 0.001) {
            const dist = Math.sqrt((startX - objX) ** 2 + (startY - objY) ** 2);
            return dist < objRadiusX + playerRadius;
        }
        
        const steps = Math.min(
            Math.ceil(distance / (playerRadius * 0.5)),
            this.MAX_RAY_STEPS
        );
        
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const checkX = startX + dx * t;
            const checkY = startY + dy * t;
            
            const inX = Math.abs(checkX - objX) < objRadiusX + playerRadius;
            const inY = Math.abs(checkY - objY) < objRadiusY + playerRadius;
            
            if (inX && inY) return true;
        }
        
        return false;
    }

    /**
     * ПРОСУНУТА ПЕРЕВІРКА КОЛІЗІЙ З CCD
     * При швидкості вище CCD_VELOCITY_THRESHOLD виконує sweep по траєкторії,
     * щоб уникнути "ghost hits" та "pass через" на великих швидкостях.
     *
     * Also passes playerVelocityY through to checkSimple so trampoline (B-07) and
     * graze (B-06) checks can use the real vertical velocity.
     */
    static checkWithCCD(
        playerX: number,
        playerY: number,
        prevPlayerX: number,
        prevPlayerY: number,
        playerVelocity: number,
        objects: GameObject[],
        currentDistance: number,
        previousDistance: number = currentDistance,
        isDashing: boolean = false,
        isSliding: boolean = false,
        playerVelocityY: number = 0
    ): CollisionResult {
        const useCCD = Math.abs(playerVelocity) >= CollisionSystem.CCD_VELOCITY_THRESHOLD ||
                       Math.abs(currentDistance - previousDistance) > CollisionSystem.PLAYER_RADIUS;

        if (!useCCD) {
            // Low speed — simple single-point check is sufficient
            const system = CollisionSystem.shared;
            return system.checkSimple(playerX, playerY, objects, currentDistance, previousDistance, isDashing, isSliding, playerVelocityY);
        }

        // CCD sweep: interpolate player position across sub-steps
        const dx = playerX - prevPlayerX;
        const dy = playerY - prevPlayerY;
        const dz = currentDistance - previousDistance;
        const travelXY = Math.sqrt(dx * dx + dy * dy);
        const playerRadius = isDashing ? CollisionSystem.PLAYER_RADIUS * 0.5 : CollisionSystem.PLAYER_RADIUS;

        const steps = Math.min(
            Math.max(2, Math.ceil(Math.max(travelXY, Math.abs(dz)) / (playerRadius * 0.85))),
            CollisionSystem.MAX_RAY_STEPS
        );

        const system = CollisionSystem.shared;
        const combined: CollisionResult = { hit: false, graze: false, object: null };
        CCD_PICKUP_SET.clear();
        for (let i = 1; i <= steps; i++) {
            // Sample XY at the middle of the same interval swept on Z, not its end.
            const t = (i - 0.5) / steps;
            const hit = system.checkSimpleInto(
                prevPlayerX + dx * t, prevPlayerY + dy * t, objects,
                previousDistance + dz * i / steps, previousDistance + dz * (i - 1) / steps,
                isDashing, isSliding, playerVelocityY,
                CCD_SCRATCH_RESULTS[i - 1]!
            );
            combined.graze ||= hit.graze;
            combined.hit ||= hit.hit;
            combined.object ??= hit.object;
            if (!combined.obstacleObject && hit.obstacleObject) {
                combined.obstacleObject = hit.obstacleObject;
                combined.wallContact = hit.wallContact;
            }
            combined.trampolineObject ??= hit.trampolineObject;
            combined.jumpedOverObject ??= hit.jumpedOverObject;
            const hitPickups = hit.pickupObjects;
            if (hitPickups) {
                for (let pickupIndex = 0; pickupIndex < hitPickups.length; pickupIndex += 1) {
                    CCD_PICKUP_SET.add(hitPickups[pickupIndex]!);
                }
            }
        }
        if (combined.obstacleObject) combined.object = combined.obstacleObject;
        if (CCD_PICKUP_SET.size > 0) {
            const pickupObjects: GameObject[] = [];
            for (const pickup of CCD_PICKUP_SET) pickupObjects.push(pickup);
            combined.pickupObjects = pickupObjects;
        }
        return combined;
    }

    /**
     * PRECISE CONTINUOUS COLLISION DETECTION (CCD)
     * Solves "Ghost Hits" and "Pass Through" bugs.
     *
     * @param playerVelocityY - Real vertical velocity from PlayerPhysics (used for B-06 graze
     *   window sizing and B-07 trampoline direction guard).
     */
    public checkSimple(
        playerX: number,
        playerY: number,
        objects: GameObject[],
        currentDistance: number,
        previousDistance: number = currentDistance,
        isDashing: boolean = false,
        isSliding: boolean = false,
        playerVelocityY: number = 0
    ): CollisionResult {
        const result: CollisionResult = {
            hit: false,
            graze: false,
            object: null,
            jumpedOverObject: null,
            trampolineObject: null
        };
        return this.checkSimpleInto(
            playerX, playerY, objects, currentDistance, previousDistance,
            isDashing, isSliding, playerVelocityY, result
        );
    }

    private checkSimpleInto(
        playerX: number,
        playerY: number,
        objects: GameObject[],
        currentDistance: number,
        previousDistance: number,
        isDashing: boolean,
        isSliding: boolean,
        playerVelocityY: number,
        result: CollisionResult
    ): CollisionResult {
        result.hit = false;
        result.graze = false;
        result.object = null;
        result.jumpedOverObject = null;
        result.trampolineObject = null;
        result.obstacleObject = null;
        result.wallContact = undefined;
        if (result.pickupObjects) result.pickupObjects.length = 0;

        const count = objects.length;
        if (count === 0) return result;

        const playerRadius = isDashing ? CollisionSystem.PLAYER_RADIUS * 0.5 : CollisionSystem.PLAYER_RADIUS;

        // Ensure zTravel assumes forward movement (distance increases)
        // If game loops or resets, handle appropriately (though usually distance increases)

        for (let i = 0; i < count; i++) {
            const obj = objects[i];
            if (!obj || !obj.active || obj.collecting || obj.bounced) continue;

            const isObstacle = obj.type === ObjectType.OBSTACLE || 
                             obj.type === ObjectType.VIRUS_KILLER || 
                             obj.type === ObjectType.IMMUNE_CELL ||
                             // GDD: all VirusTypes and ImmuneTypes are lethal obstacles with correct (narrow) hitbox
                             VIRUS_COL_SET.has(obj.type) ||
                             IMMUNE_TYPE_SET.has(obj.type) ||
                             obj.type === ObjectType.GLOBUS_NORMAL || obj.type === ObjectType.GLOBUS_ANGRY || obj.type === ObjectType.GLOBUS_BOSS;
            const isSpecialObstacle = obj.type === ObjectType.OBSTACLE_JUMP ||
                obj.type === ObjectType.OBSTACLE_SLIDE ||
                obj.type === ObjectType.OBSTACLE_DODGE ||
                obj.type === ObjectType.GLOBUS_WORM ||
                obj.type === ObjectType.BACTERIA_BLOCKER ||
                obj.type === ObjectType.CELL_MEMBRANE ||
                obj.type === ObjectType.LOW ||
                obj.type === ObjectType.HIGH ||
                obj.type === ObjectType.COMBAT ||
                // GDD: WormTypes are TRAMPOLINE obstacles, BacteriumTypes are jumpable, MembraneTypes are walls
                WORM_TYPE_SET.has(obj.type) ||
                BACTERIUM_TYPE_SET.has(obj.type) ||
                MEMBRANE_TYPE_SET.has(obj.type);

            const comic = obj.type === ObjectType.OBSTACLE_JUMP ? RUNNER_HAZARDS.jump
                : obj.type === ObjectType.OBSTACLE_SLIDE ? RUNNER_HAZARDS.slide
                : obj.type === ObjectType.OBSTACLE_DODGE ? RUNNER_HAZARDS.dodge
                : obj.type === ObjectType.BACTERIA_HAPPY ? WEAK_BACTERIUM : undefined;

            // Глубина по Z в зависимости от типа (для стабильного CCD)
            let objDepth = CollisionSystem.OBSTACLE_DEPTH_Z;
            if (comic) {
                objDepth = comic.halfDepth;
            } else if (isSpecialObstacle) {
                objDepth = CollisionSystem.OBSTACLE_SPECIAL_DEPTH_Z;
            }

            // 1. Z-AXIS SWEEP (CCD)
            // Calculate object's Z relative to player (Player is at Z=0)
            // objWorldZ = obj.z + totalDistance

            // At START of frame (previousDistance):
            const zStart = obj.position[2] + previousDistance;
            // At END of frame (currentDistance):
            const zEnd = obj.position[2] + currentDistance;

            // Collision Depth is combined radii (per-type depth)
            const collisionDepth = playerRadius + objDepth;

            // Check if the Z-interval [zStart, zEnd] overlaps with [-collisionDepth, collisionDepth]
            // We use min/max because during a frame, the relative Z changes.
            // Z usually goes from Negative (far) to Positive (behind).
            // Example: Start -0.5, End +0.5. Crosses 0.

            const minZ = Math.min(zStart, zEnd);
            const maxZ = Math.max(zStart, zEnd);

            const zOverlap = (minZ <= collisionDepth && maxZ >= -collisionDepth);

            if (!zOverlap) {
                // Not in Z range this frame.
                // Optimization: If very far, skip XY check.
                if (minZ > 20 || maxZ < -5) continue;
                // Skip collision but check graze if strictly close? 
                // No, graze also requires Z alignment.
                continue;
            }

            // Lane overlap, needed by the trampoline / jump-over checks below as well as by the hit test
            const dx = Math.abs(obj.position[0] - playerX);
            const sameLane = dx < CollisionSystem.OBSTACLE_RADIUS + playerRadius;

            // 2. Y-AXIS (HEIGHT) CHECK
            const objY = obj.position[1];
            const obstacleHeight = (obj.height != null && obj.height > 0) ? obj.height : 1.0;

            // 🛑 OBSTACLE_SLIDE / HIGH: Must slide under (Player Height Check)
            if (obj.type === ObjectType.OBSTACLE_SLIDE || obj.type === ObjectType.HIGH) {
                const clearance = objY + RUNNER_HAZARDS.slide.clearance;
                if (isSliding && playerY + SLIDING_RUNNER_HEIGHT < clearance) {
                    continue; // The low pose clears the visible gap, not just the flag.
                }
                // Else: HIT (Head bangs on it) — визуально барьер висит высоко
            }
            // 🛑 OBSTACLE_JUMP / GLOBUS_WORM / WormTypes / BacteriumTypes / VirusTypes / ImmuneTypes / LOW / COMBAT: Must jump over
            else if (obj.type === ObjectType.OBSTACLE_JUMP || obj.type === ObjectType.OBSTACLE || 
                     obj.type === ObjectType.GLOBUS_WORM || obj.type === ObjectType.VIRUS_KILLER || 
                     obj.type === ObjectType.IMMUNE_CELL || obj.type === ObjectType.BACTERIA_BLOCKER ||
                     obj.type === ObjectType.LOW || obj.type === ObjectType.COMBAT ||
                     WORM_TYPE_SET.has(obj.type) || BACTERIUM_TYPE_SET.has(obj.type) ||
                     VIRUS_COL_SET.has(obj.type) || IMMUNE_TYPE_SET.has(obj.type)) {
                const isJumpable = obj.type === ObjectType.OBSTACLE_JUMP ||
                    obj.type === ObjectType.GLOBUS_WORM || obj.type === ObjectType.BACTERIA_BLOCKER ||
                    obj.type === ObjectType.LOW || obj.type === ObjectType.COMBAT ||
                    WORM_TYPE_SET.has(obj.type) || BACTERIUM_TYPE_SET.has(obj.type);
                const clearHeight = (isJumpable ? CollisionSystem.OBSTACLE_JUMP_HEIGHT : CollisionSystem.JUMP_CLEAR_HEIGHT) * obstacleHeight;
                if (playerY > objY + clearHeight) {
                    if (obj.type === ObjectType.BACTERIA_BLOCKER && sameLane) {
                        result.jumpedOverObject = obj;
                    }
                    continue; // Jumped over safely
                }
                // GDD ObstacleType.TRAMPOLINE: WormTypes in landing zone → bounce, no damage.
                // B-07: Also require playerVelocityY <= 0 (falling or at peak) to avoid a
                // false bounce when the player jumps upward through the worm's top surface
                // — the old check fired whenever playerY > TRAMPOLINE_MIN_Y regardless of
                // whether the player was ascending or descending, causing spurious bounces.
                if (sameLane && WORM_TYPE_SET.has(obj.type) && playerY > objY + TRAMPOLINE_MIN_Y && playerVelocityY <= 0) {
                    result.trampolineObject = obj;
                    continue; // Trampoline bounce, no hit
                }
            }
            // 🛑 OBSTACLE_DODGE / CELL_MEMBRANE / BACILLUS / MembraneTypes: Tall Wall (Cannot Jump Over)
            else if (obj.type === ObjectType.OBSTACLE_DODGE || obj.type === ObjectType.CELL_MEMBRANE ||
                     (obj.type as ObjectType) === ObjectType.BACILLUS_MAGNUS ||
                     MEMBRANE_TYPE_SET.has(obj.type)) {
                // No Y escape — only lane dodge
            }

            // 3. X-AXIS (LANE) CHECK — для DODGE можно чуть расширить ширину столкновения
            const isPickup = !isObstacle && !isSpecialObstacle;
            // A hovering coin is a reward for the route that actually reaches it.
            const collectHeight = playerY + (isSliding ? 0.23 : 0.38);
            if (isPickup && Math.abs(collectHeight - objY) > 0.92) continue;

            // Keep collision width aligned with the rendered obstacle scale.
            // The renderer uses width as a full visual width, so collision uses
            // its half-extent rather than a generic radius for every type.
            let hitDistX = !isPickup
                ? CollisionSystem.OBSTACLE_RADIUS + playerRadius
                : CollisionSystem.PICKUP_RADIUS + playerRadius;
            const renderedHalfWidth = obj.width != null && obj.width > 0
                ? obj.width * 0.5
                : (comic?.width ?? 0) * 0.5;
            const usesExplicitWidth = obj.type === ObjectType.BACTERIA_HAPPY || obj.type === ObjectType.OBSTACLE_JUMP ||
                obj.type === ObjectType.OBSTACLE_SLIDE ||
                obj.type === ObjectType.OBSTACLE_DODGE ||
                obj.type === ObjectType.CELL_MEMBRANE ||
                (obj.type as ObjectType) === ObjectType.BACILLUS_MAGNUS;
            if (!isPickup && usesExplicitWidth && renderedHalfWidth > 0) {
                hitDistX = renderedHalfWidth + playerRadius;
            }
            if (dx < hitDistX) {
                // HIT CONFIRMED
                result.hit = true;
                if (isPickup) {
                    (result.pickupObjects ??= []).push(obj);
                    result.object ??= obj;
                } else {
                    if (!result.obstacleObject) {
                        result.obstacleObject = obj;
                        if (obj.type === ObjectType.OBSTACLE_DODGE) {
                            result.wallContact = dx <= renderedHalfWidth * .72 ? 'front' : 'edge';
                        }
                    }
                    result.object = result.obstacleObject;
                }
            } else if (!isPickup) {
                // B-06: The old hard-coded graze window (|zEnd| < 1.0) was too narrow at high
                // forward speeds (v > 30 u/s → object travels 0.5 u/frame, passes 1.0 in <2
                // frames, meaning graze fires only once or not at all).
                // Fix: scale the window by forward speed so it always spans at least 2 frames.
                // `currentDistance - previousDistance` is the per-substep travel distance in
                // world units.  A multiplier of 3 gives comfortable headroom at all speeds.
                const forwardTravelPerStep = Math.abs(currentDistance - previousDistance);
                const grazeZWindow = Math.max(1.5, forwardTravelPerStep * 3);
                const grazeDistance = CollisionSystem.GRAZE_RADIUS + playerRadius;
                if (dx < grazeDistance && Math.abs(zEnd) < grazeZWindow) {
                    result.graze = true;
                    result.object ??= obj;
                }
            }
        }

        return result;
    }
}
