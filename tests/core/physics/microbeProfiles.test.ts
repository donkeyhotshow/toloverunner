import { expect, it } from 'vitest';
import { CollisionSystem } from '../../../core/physics/CollisionSystem';
import { activeHitProtection } from '../../../core/physics/runnerProtection';
import { RUNNER_HAZARDS } from '../../../core/physics/runnerHazards';
import { createComicVirus } from '../../../components/World/comicVirusGeometry';
import { ObjectType, type GameObject } from '../../../types';

const profiles = {
    jump: ObjectType.OBSTACLE_JUMP,
    slide: ObjectType.OBSTACLE_SLIDE,
    dodge: ObjectType.OBSTACLE_DODGE,
    weak: ObjectType.BACTERIA_HAPPY,
} as const;

function createHazard(kind: keyof typeof profiles): GameObject {
    const p = RUNNER_HAZARDS[kind];
    return { id: kind, active: true, type: profiles[kind], position: [0, 0, 0], width: p.width, height: p.height };
}

it('keeps jump, crouch and lane-change rules distinct with the real collision engine', () => {
    const system = new CollisionSystem();
    const jump = createHazard('jump');
    const slide = createHazard('slide');
    const wall = createHazard('dodge');
    expect(system.checkSimple(0, 0, [jump], 0).hit).toBe(true);
    expect(system.checkSimple(0, RUNNER_HAZARDS.jump.height + .05, [jump], 0).hit).toBe(false);
    expect(system.checkSimple(0, 2.4, [slide], 0).hit).toBe(true);
    expect(system.checkSimple(0, 0, [slide], 0, 0, true, false).hit).toBe(true);
    expect(system.checkSimple(0, 0, [slide], 0, 0, false, true).hit).toBe(false);
    expect(system.checkSimple(0, 1.1, [slide], 0, 0, false, true).hit).toBe(true);
    expect(system.checkSimple(0, 4.8, [wall], 0, 0, false, true).hit).toBe(true);
    expect(system.checkSimple(2, 0, [wall], 0).hit).toBe(false);
});

it('checks normalized model bounds and keeps all four near-field collisions on fast frames', () => {
    for (const kind of ['jump', 'slide', 'dodge', 'weak'] as const) {
        const geo = createComicVirus(kind);
        const bounds = geo.boundingBox!;
        expect(geo.groups).toHaveLength(4);
        expect(bounds.max.x - bounds.min.x).toBeCloseTo(1);
        expect(bounds.max.y - bounds.min.y).toBeCloseTo(1);
        expect(bounds.max.z - bounds.min.z).toBeCloseTo(1);
        expect(Array.from(geo.getAttribute('normal').array).every(Number.isFinite)).toBe(true);
        expect(CollisionSystem.checkWithCCD(0, 0, 0, 0, 45, [createHazard(kind)], .9, -.9).obstacleObject?.type).toBe(profiles[kind]);
        geo.dispose();
    }
});


it('does not let an ordinary dash phase through the hanging cell or the wall', () => {
    const dash = { isImmortalityActive: false, isInvincible: true, invincibilityTimer: 0 };
    expect(activeHitProtection(ObjectType.OBSTACLE_SLIDE, dash)).toBe(false);
    expect(activeHitProtection(ObjectType.OBSTACLE_DODGE, dash)).toBe(false);
    expect(activeHitProtection(ObjectType.OBSTACLE_JUMP, dash)).toBe(true);
    expect(activeHitProtection(ObjectType.OBSTACLE_DODGE, { ...dash, invincibilityTimer: 1 })).toBe(true);
    expect(activeHitProtection(ObjectType.OBSTACLE_SLIDE, { ...dash, isImmortalityActive: true })).toBe(true);
});

it('labels center and shoulder wall contacts separately during a sweep', () => {
    const probe = (x: number) => CollisionSystem.checkWithCCD(x, 0, x, 0, 60, [createHazard('dodge')], 1, -1);
    expect(probe(0).wallContact).toBe('front');
    expect(probe(RUNNER_HAZARDS.dodge.width * .48).wallContact).toBe('edge');
    expect(probe(2).hit).toBe(false);
});
