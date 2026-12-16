import { describe, expect, it } from 'vitest';
import { ObjectType, type GameObject } from '../../../types';
import { PlayerPhysics } from '../../../core/physics/PlayerPhysicsLogic';
import { CollisionSystem } from '../../../core/physics/CollisionSystem';
import { PhysicsStabilizer } from '../../../core/physics/PhysicsStabilizer';

const tick = 1 / 60;
const obstacle = (type: ObjectType, x = 0, z = -10): GameObject => ({
  id: type, type, position: [x, 0, z], active: true, width: 1.3, height: 1,
});

describe('runner contact and controls', () => {
  it('gives a tap enough ground time and never leaves a swipe slide stuck', () => {
    const p = new PlayerPhysics();
    p.requestSlide();
    p.releaseSlide();
    for (let i = 0; i < 16; i++) p.update(tick);
    expect(p.isSliding).toBe(true);
    for (let i = 0; i < 2; i++) p.update(tick);
    expect(p.isSliding).toBe(false);
    p.requestSlide(true);
    for (let i = 0; i < 31; i++) p.update(tick);
    expect(p.isSliding).toBe(false);
  });

  it('fast-falls on air down and starts the queued slide only after contact', () => {
    const p = new PlayerPhysics();
    p.jump(false);
    for (let i = 0; i < 12; i++) p.update(tick);
    p.requestSlide();
    p.releaseSlide();
    expect(p.velocity.y).toBeLessThan(0);
    expect(p.isSliding).toBe(false);
    for (let i = 0; i < 20 && !p.isGrounded; i++) p.update(tick);
    expect(p.isGrounded).toBe(true);
    expect(p.isSliding).toBe(true);
    p.clearInput();
    expect(p.isSliding).toBe(false);
  });

  it('resets all player position buffers to the configured ground plane', () => {
    const p = new PlayerPhysics();
    p.config.groundY = 2;
    p.reset();
    expect(p.position.y).toBe(2);
    expect(p.previousPosition.y).toBe(2);
    expect(p.renderPosition.y).toBe(2);
    expect(p.isGrounded).toBe(true);
  });

  it('lands on the configured ground plane instead of a hard-coded zero height', () => {
    const p = new PlayerPhysics();
    p.config.groundY = 2;
    p.position.y = 2;
    p.jump(false);
    for (let i = 0; i < 120 && !p.isGrounded; i++) p.update(tick);
    expect(p.isGrounded).toBe(true);
    expect(p.position.y).toBe(2);
  });

  it('turns a short jump into a useful hop, not an animation-only input', () => {
    const p = new PlayerPhysics();
    p.jump(false);
    p.stopJump();
    let peak = 0;
    for (let i = 0; i < 45; i++) {
      p.update(tick);
      peak = Math.max(peak, p.position.y);
    }
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.5);
    expect(p.isGrounded).toBe(true);
  });

  it('accepts a jump pressed just before landing after the second jump', () => {
    const p = new PlayerPhysics();
    p.position.y = 0.15;
    p.velocity.y = -11;
    p.isGrounded = false;
    p.isJumping = true;
    p.jumpsRemaining = 0;
    p.requestJump();
    p.stopJump();
    p.update(tick);
    expect(p.isGrounded).toBe(false);
    expect(p.isJumping).toBe(true);
    expect(p.velocity.y).toBeGreaterThan(0);
    expect(p.velocity.y).toBeLessThan(11);
  });

  it('buffers the swipe just before ground instead of spending the remaining air jump', () => {
    const p = new PlayerPhysics();
    p.isGrounded = false;
    p.position.y = .12;
    p.velocity.y = -2;
    p.jumpsRemaining = 1;
    p.requestJump(true);
    p.update(tick);
    expect(p.jumpsRemaining).toBe(1);
    expect(p.velocity.y).toBeLessThan(0);
    for (let i = 0; i < 10 && p.velocity.y <= 0; i++) p.update(tick);
    expect(p.velocity.y).toBeGreaterThan(0);
    expect(p.jumpsRemaining).toBe(1);
  });

  it.each([
    { label: 'ascending near the ground', height: 0.12, velocity: 0.1 },
    { label: 'near the apex', height: 0.12, velocity: 0 },
  ])('buffers a near-ground swipe while $label without spending the air jump', ({ height, velocity }) => {
    const p = new PlayerPhysics();
    p.isGrounded = false;
    p.isJumping = true;
    p.position.y = height;
    p.velocity.y = velocity;
    p.jumpsRemaining = 1;

    p.requestJump(true);
    p.update(tick);
    expect(p.jumpsRemaining).toBe(1);

    let sawDescent = false;
    let landingJumpStarted = false;
    for (let i = 0; i < 30; i++) {
      p.update(tick);
      if (p.velocity.y < 0) sawDescent = true;
      if (sawDescent && p.velocity.y > 0) {
        landingJumpStarted = true;
        break;
      }
    }
    expect(landingJumpStarted).toBe(true);
    expect(p.isGrounded).toBe(false);
    expect(p.jumpsRemaining).toBe(1);
    expect(p.isJumping).toBe(true);
  });

  it('distinguishes the three silhouettes across a fast sweep', () => {
    const collides = (type: ObjectType, x: number, y: number, slide = false) =>
      CollisionSystem.checkWithCCD(x, y, x, y, 80, [obstacle(type)], 11.6, 8.4, false, slide).hit;
    expect(collides(ObjectType.OBSTACLE_JUMP, 0, 0)).toBe(true);
    expect(collides(ObjectType.OBSTACLE_JUMP, 0, 1.15)).toBe(false);
    expect(collides(ObjectType.OBSTACLE_SLIDE, 0, 0)).toBe(true);
    expect(collides(ObjectType.OBSTACLE_SLIDE, 0, 0, true)).toBe(false);
    expect(collides(ObjectType.OBSTACLE_SLIDE, 0, 0.55, true)).toBe(true);
    expect(collides(ObjectType.OBSTACLE_DODGE, 0, 4)).toBe(true);
    expect(collides(ObjectType.OBSTACLE_DODGE, 2, 0)).toBe(false);
  });

  it('requires jumping for a high coin without hiding coins on the ground', () => {
    const system = new CollisionSystem();
    const high: GameObject = { ...obstacle(ObjectType.COIN), position: [0, 1.5, -10] };
    const low: GameObject = { ...obstacle(ObjectType.COIN), position: [0, 0.5, -10] };
    expect(system.checkSimple(0, 0, [high], 10).hit).toBe(false);
    expect(system.checkSimple(0, 1.15, [high], 10).hit).toBe(true);
    expect(system.checkSimple(0, 0, [low], 10).hit).toBe(true);
  });

  it.each([30, 60, 120, 144])('checks the same distance without holes at %d render fps', fps => {
    const fixed = new PhysicsStabilizer();
    const player = new PlayerPhysics();
    let swept = 0;
    let contact = false;
    const wall = obstacle(ObjectType.OBSTACLE_DODGE, 0, -11);
    for (let frame = 1; frame <= fps; frame++) {
      const last = swept;
      const end = frame * 55 / fps;
      fixed.update(1 / fps, (dt, index, count) => {
        const next = index + 1 === count ? end : last + (end - last) * (index + 1) / count;
        const result = CollisionSystem.checkWithCCD(0, 0, 0, 0, (next - swept) / dt, [wall], next, swept);
        contact ||= result.hit;
        swept = next;
        player.update(dt);
      });
    }
    expect(contact).toBe(true);
    expect(swept).toBeCloseTo(55);
  });
});
