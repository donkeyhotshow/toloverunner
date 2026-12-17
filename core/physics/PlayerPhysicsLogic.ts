
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { LANE_WIDTH } from '../../constants';
import { GRAVITY_Y, JUMP_FORCE_Y, DOUBLE_JUMP_FORCE, ASCENT_GRAVITY_MULTIPLIER, FALL_GRAVITY_MULTIPLIER, INPUT_BUFFER_SECONDS, COYOTE_TIME_SECONDS, APEX_HANG_SECONDS, APEX_HANG_VELOCITY, APEX_HANG_GRAVITY_MULTIPLIER, FAST_FALL_VELOCITY } from '../../constants/physicsConfig';
import { safeDeltaTime } from '../../utils/safeMath';
import { validateLane } from '../../utils/laneUtils';
import { logger } from '../../utils/logger';
import { eventBus } from '../../utils/eventBus';

export class PlayerPhysics {
    public position = new THREE.Vector3();
    public velocity = new THREE.Vector3();

    public previousPosition = new THREE.Vector3();
    public renderPosition = new THREE.Vector3();

    public targetLane = 0;
    public currentLanePos = 0;

    public isGrounded = true;
    public isJumping = false;
    public isDoubleJumping = false;
    public isSliding = false;
    public jumpsRemaining = 2;

    private jumpBufferTimer = 0;
    private coyoteTimer = 0;
    private wasGrounded = true;
    private slideTimer = 0;
    private slideElapsed = 0;
    private slideHeld = false;
    private pulseSlide = false;
    private slideBuffer = 0;
    private diveQueued = false;
    private jumpOnLanding = false;
    private jumpReleased = false;
    private apexHangTimer = 0;
    private apexHangUsed = false;

    public config = {
        gravity: GRAVITY_Y,
        jumpForce: JUMP_FORCE_Y,
        doubleJumpForce: DOUBLE_JUMP_FORCE,
        laneSpeed: 31,
        maxVelocity: 200,
        groundY: 0,
        jumpBuffer: INPUT_BUFFER_SECONDS,
        coyoteTime: COYOTE_TIME_SECONDS,
        airControl: 0.8,
        recoilForce: 18,
        recoilDamping: 0.90,
        slideDuration: 0.7
    };

    private laneVelocity = 0;
    private recoilVelocity = new THREE.Vector3();
    private updateCount = 0;

    constructor() {
        this.reset();
    }

    reset() {
        const groundY = Number.isFinite(this.config.groundY) ? this.config.groundY : 0;
        this.position.set(0, groundY, 0);
        this.velocity.set(0, 0, 0);
        this.previousPosition.set(0, groundY, 0);
        this.renderPosition.set(0, groundY, 0);
        this.targetLane = 0;
        this.currentLanePos = 0;
        this.laneVelocity = 0;
        this.recoilVelocity.set(0, 0, 0);
        this.isGrounded = true;
        this.isJumping = false;
        this.isDoubleJumping = false;
        this.isSliding = false;
        this.jumpsRemaining = 2;
        this.jumpBufferTimer = 0;
        this.coyoteTimer = 0;
        this.slideTimer = 0;
        this.wasGrounded = true;
        this.slideElapsed = 0;
        this.slideHeld = this.pulseSlide = this.jumpReleased = false;
        this.slideBuffer = 0;
        this.diveQueued = this.jumpOnLanding = false;
        this.apexHangTimer = 0;
        this.apexHangUsed = false;
        this.updateCount = 0;
    }

    setLane(laneIndex: number) {
        this.targetLane = validateLane(laneIndex);
    }

    applyRecoil(force: THREE.Vector3) {
        const MAX_RECOIL = 40;
        this.recoilVelocity.add(force);
        if (this.recoilVelocity.lengthSq() > MAX_RECOIL * MAX_RECOIL) {
            this.recoilVelocity.normalize().multiplyScalar(MAX_RECOIL);
        }
    }

    requestJump(fromSwipe = false): void {
        // A near-ground swipe is buffered for landing instead of consuming the
        // remaining air jump. Solve the ballistic ground-contact time for both
        // ascent and descent; the live simulation uses 1.15g while rising and
        // 2g while falling.
        const groundY = Number.isFinite(this.config.groundY) ? this.config.groundY : 0;
        const height = Math.max(0, this.position.y - groundY);
        const gravity = this.config.gravity;
        let landingSeconds = Infinity;
        if (Number.isFinite(gravity) && gravity > 0 && Number.isFinite(this.velocity.y)) {
            if (this.velocity.y >= 0) {
                const ascentGravity = gravity * ASCENT_GRAVITY_MULTIPLIER;
                const timeToApex = this.velocity.y / ascentGravity;
                const apexHeight = height + this.velocity.y ** 2 / (2 * ascentGravity);
                // The simulation switches to 2g after the apex, so use the
                // exact fall time under that acceleration rather than one
                // constant-gravity approximation for the entire arc.
                landingSeconds = timeToApex + Math.sqrt(apexHeight / gravity);
            } else {
                const fallGravity = gravity * FALL_GRAVITY_MULTIPLIER;
                const discriminant = this.velocity.y ** 2 + 2 * fallGravity * height;
                landingSeconds = (this.velocity.y + Math.sqrt(discriminant)) / fallGravity;
            }
        }
        this.jumpOnLanding = fromSwipe && !this.isGrounded &&
            Number.isFinite(landingSeconds) && landingSeconds >= 0 &&
            landingSeconds <= this.config.jumpBuffer;
        this.diveQueued = false;
        this.slideBuffer = 0;
        this.jumpBufferTimer = this.config.jumpBuffer;
        this.jumpReleased = false;
    }

    requestSlide(pulse = false): void {
        if (this.isSliding) {
            if (pulse && this.slideTimer <= this.config.jumpBuffer) {
                this.slideBuffer = this.config.jumpBuffer;
                this.jumpBufferTimer = 0;
            }
            return;
        }
        this.jumpBufferTimer = 0;
        this.jumpOnLanding = false;
        this.slideHeld = !pulse;
        this.pulseSlide = pulse;
        if (this.isGrounded) {
            this.startSlide();
        } else {
            // Down in the air is a fast fall, not immunity to a hanging hazard.
            this.velocity.y = Math.min(this.velocity.y, FAST_FALL_VELOCITY);
            this.apexHangTimer = 0;
            this.apexHangUsed = true;
            this.slideBuffer = .15;
            this.diveQueued = true;
        }
    }

    private startSlide(): void {
        this.isSliding = true;
        this.slideElapsed = 0;
        this.slideTimer = this.pulseSlide ? 0.5 : this.config.slideDuration;
        this.slideBuffer = 0;
        this.diveQueued = false;
    }

    private consumeBufferedJump() {
        const earlyRelease = this.jumpReleased;
        if (!this.jump(false)) return;
        this.jumpReleased = false;
        this.jumpOnLanding = false;
        if (earlyRelease) this.stopJump();
        eventBus.emit('player:jump', undefined);
    }

    releaseSlide(): void {
        this.slideHeld = false;
    }

    clearInput(): void {
        this.jumpBufferTimer = this.slideBuffer = 0;
        this.diveQueued = this.jumpOnLanding = false;
        this.releaseSlide();
        this.stopSlide();
    }

    stopSlide(): void {
        this.isSliding = false;
        this.slideTimer = this.slideElapsed = 0;
    }

    jump(isDouble: boolean): boolean {
        const canJumpFromGround = this.isGrounded || this.coyoteTimer > 0;

        if (canJumpFromGround && this.jumpsRemaining === 2) {
            this.velocity.y = this.config.jumpForce;
            this.apexHangTimer = 0;
            this.apexHangUsed = false;
            this.isGrounded = false;
            this.isJumping = true;
            this.isSliding = false;
            this.slideTimer = 0;
            this.jumpsRemaining = 1;
            this.coyoteTimer = 0;
            this.jumpBufferTimer = 0;
            return true;
        } else if (this.jumpsRemaining > 0 && (isDouble || !canJumpFromGround)) {
            this.velocity.y = this.config.doubleJumpForce;
            this.apexHangTimer = 0;
            this.apexHangUsed = false;
            this.isDoubleJumping = true;
            this.isSliding = false;
            this.slideTimer = 0;
            this.jumpsRemaining--;
            this.jumpBufferTimer = 0;
            return true;
        }
        return false;
    }

    stopJump(): void {
        this.jumpReleased = this.jumpBufferTimer > 0;
        if (this.isJumping && this.velocity.y > 10.2) this.velocity.y = 10.2;
    }

    update(dt: number) {
        if (!Number.isFinite(dt) || dt <= 0) return;
        const safeDt = safeDeltaTime(dt, 0.05, 0.0001);
        this.updateCount++;

        this.previousPosition.copy(this.position);

        if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= safeDt;
        if (this.wasGrounded && !this.isGrounded && !this.isJumping) {
            this.coyoteTimer = this.config.coyoteTime;
        } else if (this.coyoteTimer > 0) {
            this.coyoteTimer -= safeDt;
        }
        this.wasGrounded = this.isGrounded;

        if (this.jumpBufferTimer > 0 && this.isGrounded && !this.isSliding) this.consumeBufferedJump();
        else if (this.jumpBufferTimer > 0 && !this.isSliding && !this.jumpOnLanding && (this.coyoteTimer > 0 || this.jumpsRemaining > 0)) {
            this.consumeBufferedJump();
        }

        this.slideBuffer = Math.max(0, this.slideBuffer - safeDt);
        if (this.isSliding) {
            this.slideTimer -= safeDt;
            this.slideElapsed += safeDt;
            if (this.slideTimer <= 0 || (!this.pulseSlide && !this.slideHeld && this.slideElapsed >= 0.28)) {
                this.stopSlide();
                if (this.slideBuffer > 0) this.startSlide();
                else if (this.jumpBufferTimer > 0) this.consumeBufferedJump();
            }
        }

        const targetX = this.targetLane * LANE_WIDTH;
        // Exact critically damped solution: direction changes are smooth and don't
        // overshoot under long frames. 30 and 120 Hz trace the same lane trajectory.
        const frequency = this.config.laneSpeed * (this.isGrounded ? 1 : this.config.airControl);
        const error = this.currentLanePos - targetX;
        const term = this.laneVelocity + frequency * error;
        const decay = Math.exp(-frequency * safeDt);
        this.currentLanePos = targetX + (error + term * safeDt) * decay;
        this.laneVelocity = (this.laneVelocity - frequency * term * safeDt) * decay;
        if (Math.abs(this.currentLanePos - targetX) < .0001 && Math.abs(this.laneVelocity) < .01) {
            this.currentLanePos = targetX;
            this.laneVelocity = 0;
        }

        const maxLaneX = LANE_WIDTH * 2;
        this.currentLanePos = Math.max(-maxLaneX, Math.min(maxLaneX, this.currentLanePos));
        this.position.x = this.currentLanePos;
        this.velocity.x = this.laneVelocity;

        this.position.addScaledVector(this.recoilVelocity, safeDt);
        this.position.x = Math.max(-maxLaneX, Math.min(maxLaneX, this.position.x));
        // Recoil is visual/vertical; the runner and colliders share the same Z plane.
        this.position.z = 0;
        this.recoilVelocity.multiplyScalar(this.config.recoilDamping ** (safeDt * 60));
        if (this.recoilVelocity.lengthSq() < 0.01) this.recoilVelocity.set(0, 0, 0);

        if (!this.isGrounded) {
            const isFalling = this.velocity.y < 0;
            let gravityMult = isFalling ? FALL_GRAVITY_MULTIPLIER : ASCENT_GRAVITY_MULTIPLIER;
            // A single short low-gravity window softens the apex without changing
            // the jump's clear height or weakening the accelerated descent.
            if (!isFalling && !this.apexHangUsed && this.velocity.y <= APEX_HANG_VELOCITY) {
                this.apexHangUsed = true;
                this.apexHangTimer = APEX_HANG_SECONDS;
            }
            if (this.apexHangTimer > 0) {
                this.apexHangTimer = Math.max(0, this.apexHangTimer - safeDt);
                gravityMult *= APEX_HANG_GRAVITY_MULTIPLIER;
            }
            this.velocity.y -= (this.config.gravity * gravityMult) * safeDt;
            this.velocity.y = Math.max(this.velocity.y, -55);
        } else {
            this.apexHangTimer = 0;
        }

        this.position.y += this.velocity.y * safeDt;

        if (this.updateCount % 100 === 0) {
            logger.log(`[STABILITY] Dist: ${this.position.z.toFixed(2)} | PlayerY: ${this.position.y.toFixed(6)} | Grounded: ${this.isGrounded}`);
        }

        const currentGroundY = Number.isFinite(this.config.groundY) ? this.config.groundY : 0;
        const TOLERANCE = 0.01;

        if (this.position.y <= currentGroundY + TOLERANCE) {
            this.position.y = currentGroundY;
            const impactSpeed = Math.abs(this.velocity.y);
            this.velocity.y = 0;

            if (!this.isGrounded) {
                this.isGrounded = true;
                this.isJumping = false;
                this.isDoubleJumping = false;
                this.jumpsRemaining = 2;
                this.coyoteTimer = 0;
                this.stopSlide();
                if (this.diveQueued || this.slideBuffer > 0) this.startSlide();
                this.recoilVelocity.set(0, 0, 0);
                eventBus.emit('player:landed', { squashIntensity: impactSpeed / 20 });
                if (this.jumpBufferTimer > 0 && !this.isSliding) this.consumeBufferedJump();
                eventBus.emit('system:play-sound', {
                    sound: 'swipe',
                    volume: 0.25 + Math.min(1, impactSpeed / 40) * 0.4,
                    pitch: 0.7,
                });
            }
        } else {
            this.isGrounded = false;
        }

        if (this.isGrounded) {
            this.isJumping = false;
            this.isDoubleJumping = false;
        }

        if (!Number.isFinite(this.position.x)) this.position.x = targetX;
        if (!Number.isFinite(this.position.y)) this.position.y = currentGroundY;
        if (!Number.isFinite(this.position.z)) this.position.z = 0;

        if (!Number.isFinite(this.velocity.x)) this.velocity.x = 0;
        if (!Number.isFinite(this.velocity.y)) this.velocity.y = 0;
        if (!Number.isFinite(this.velocity.z)) this.velocity.z = 0;

        this.velocity.x = Math.max(-this.config.maxVelocity, Math.min(this.config.maxVelocity, this.velocity.x));
        this.velocity.y = Math.max(-this.config.maxVelocity, Math.min(this.config.maxVelocity, this.velocity.y));
        this.velocity.z = Math.max(-this.config.maxVelocity, Math.min(this.config.maxVelocity, this.velocity.z));
    }

    getInterpolatedPosition(alpha: number): THREE.Vector3 {
        this.renderPosition.lerpVectors(this.previousPosition, this.position, alpha);
        return this.renderPosition;
    }

    getDebugInfo(): string {
        return [
            `Pos: (${this.position.x.toFixed(2)}, ${this.position.y.toFixed(2)})`,
            `Lane: ${this.targetLane} (v: ${this.laneVelocity.toFixed(2)})`,
            `Grounded: ${this.isGrounded}, Slide: ${this.isSliding}`,
            `Recoil: ${this.recoilVelocity.length().toFixed(2)}`
        ].join('\n');
    }
}

