import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PlayerPhysics } from '../../../core/physics/PlayerPhysicsLogic';

const step = (p: PlayerPhysics, seconds: number, dt: number) => {
    for (let t = 0; t < seconds; t += dt) p.update(dt);
};
const apex = (dt: number) => {
    const p = new PlayerPhysics();
    p.requestJump();
    let max = 0;
    for (let t = 0; t < 1.5; t += dt) {
        p.update(dt);
        max = Math.max(max, p.position.y);
    }
    return { max, landed: p.isGrounded };
};

describe('PlayerPhysics edge cases (current implementation)', () => {
    it('ignores non-finite and non-positive deltaTime', () => {
        const p = new PlayerPhysics();
        p.requestJump();
        const before = p.position.clone();
        for (const dt of [0, -1, NaN, Infinity, -Infinity]) p.update(dt);
        expect(p.position.equals(before)).toBe(true);
        expect(Number.isFinite(p.velocity.y)).toBe(true);
    });

    it('clamps a huge deltaTime to the same step as the safe maximum', () => {
        const a = new PlayerPhysics();
        const b = new PlayerPhysics();
        a.requestJump();
        b.requestJump();
        a.update(0.05);
        b.update(5);
        expect(b.position.y).toBeCloseTo(a.position.y, 6);
        expect(b.velocity.y).toBeCloseTo(a.velocity.y, 6);
    });

    it('stays finite and grounded-consistent over a long mixed-input run', () => {
        const p = new PlayerPhysics();
        for (let i = 0; i < 6000; i++) {
            if (i % 37 === 0) p.requestJump();
            if (i % 53 === 0) p.requestSlide();
            if (i % 71 === 0) p.setLane((i % 3) - 1);
            p.update(1 / 60);
            expect(Number.isFinite(p.position.y)).toBe(true);
            expect(Number.isFinite(p.position.x)).toBe(true);
            expect(Number.isFinite(p.velocity.y)).toBe(true);
            expect(p.position.y).toBeGreaterThanOrEqual(-1e-6);
        }
    });

    it('jump apex is comparable at 30, 60 and 120 Hz and the player always lands', () => {
        const a30 = apex(1 / 30);
        const a60 = apex(1 / 60);
        const a120 = apex(1 / 120);
        expect(a30.landed && a60.landed && a120.landed).toBe(true);
        expect(a60.max).toBeGreaterThan(0.5);
        expect(Math.abs(a30.max - a120.max) / a120.max).toBeLessThan(0.15);
        expect(Math.abs(a60.max - a120.max) / a120.max).toBeLessThan(0.1);
    });

    it('caps recoil velocity magnitude', () => {
        const p = new PlayerPhysics();
        p.applyRecoil(new THREE.Vector3(0, 0, 1000));
        p.applyRecoil(new THREE.Vector3(1000, 0, 0));
        expect((p as unknown as { recoilVelocity: THREE.Vector3 }).recoilVelocity.length()).toBeLessThanOrEqual(40 + 1e-6);
    });

    it('clearInput drops buffered jump/slide and any active slide', () => {
        const p = new PlayerPhysics();
        p.requestSlide();
        p.update(1 / 60);
        p.requestJump();
        p.clearInput();
        expect(p.isSliding).toBe(false);
        p.update(1 / 60);
        expect(p.isSliding).toBe(false);
        expect(p.position.y).toBeCloseTo(0, 6);
    });

    it('reset restores the initial state after jumping and switching lanes', () => {
        const p = new PlayerPhysics();
        p.setLane(1);
        p.requestJump();
        step(p, 0.3, 1 / 60);
        p.reset();
        expect(p.position.y).toBeCloseTo(0, 6);
        expect(p.velocity.y).toBe(0);
        expect(p.isGrounded).toBe(true);
        expect(p.jumpsRemaining).toBe(2);
        expect(p.targetLane).toBe(0);
    });

    it('never exceeds the outer lanes when given out-of-range lane indexes', () => {
        const p = new PlayerPhysics();
        p.setLane(99);
        step(p, 2, 1 / 60);
        const right = p.position.x;
        p.setLane(-99);
        step(p, 2, 1 / 60);
        const left = p.position.x;
        expect(right).toBeGreaterThan(0);
        expect(left).toBeLessThan(0);
        expect(Math.abs(right)).toBeLessThan(10);
        expect(Math.abs(left)).toBeLessThan(10);
    });
});
