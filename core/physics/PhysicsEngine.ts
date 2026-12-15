/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PhysicsEngine - SIMPLIFIED VERSION
 */

import { PlayerPhysics } from './PlayerPhysicsLogic';
import { CollisionSystem } from './CollisionSystem';
import { GameObject } from '../../types';
import { eventBus } from '../../utils/eventBus';

export interface PhysicsEngineOptions {
    cellSize?: number;
    maxObjects?: number;
}

export class PhysicsEngine {
    private playerPhysics: PlayerPhysics;

    constructor(_options?: PhysicsEngineOptions) {
        this.playerPhysics = new PlayerPhysics();
    }

    update(dt: number, gameObjects: GameObject[], currentDistance: number, moveDist: number, _incremental: boolean = false, isDashing: boolean = false) {
        const prevX = this.playerPhysics.position.x;
        const prevY = this.playerPhysics.position.y;

        this.playerPhysics.update(dt);

        const px = this.playerPhysics.position.x;
        const py = this.playerPhysics.position.y;
        const previousDistance = currentDistance - moveDist;

        return CollisionSystem.checkWithCCD(
            px, py,
            prevX, prevY,
            moveDist / Math.max(dt, 0.001),
            gameObjects,
            currentDistance,
            previousDistance,
            isDashing,
            this.playerPhysics.isSliding,
            this.playerPhysics.velocity.y
        );
    }

    insertObject(_obj: GameObject) { }
    removeObject(_obj: GameObject) { }

    getPlayerPhysics() {
        return this.playerPhysics;
    }

    /** Returns true if a jump actually started (ground or double). Emits player:jump for SFX/UI. */
    jump(): boolean {
        const isDouble = !this.playerPhysics.isGrounded && this.playerPhysics.jumpsRemaining === 1;
        const ok = this.playerPhysics.jump(isDouble);
        if (!ok) this.playerPhysics.requestJump();
        if (ok) {
            eventBus.emit('player:jump', undefined);
            if (isDouble || this.playerPhysics.isDoubleJumping) {
                eventBus.emit('system:play-sound', { sound: 'doubleJump', volume: 0.55, pitch: 1.15 });
            }
        }
        return ok;
    }

    stopJump() {
        this.playerPhysics.stopJump();
    }

    dispose() { }
}

export default PhysicsEngine;
