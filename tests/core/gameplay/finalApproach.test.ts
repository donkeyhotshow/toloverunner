import { describe, expect, it, vi } from 'vitest';
import { ObjectType, type GameObject } from '../../../types';
import { isFinalApproachPickup, retainFinalApproachPickups, shouldDiscardFinalApproachSpawn } from '../../../core/gameplay/finalApproach';
import { GameMode } from '../../../types';

function object(id: string, type: ObjectType, active = true): GameObject {
    return { id, type, position: [0, 0, -10], active };
}

describe('final approach object cleanup', () => {
    it('keeps pickups and releases all active obstacles and enemy types', () => {
        const coin = object('coin', ObjectType.COIN);
        const gene = object('gene', ObjectType.GENE);
        const jump = object('jump', ObjectType.OBSTACLE_JUMP);
        const slide = object('slide', ObjectType.OBSTACLE_SLIDE);
        const bacteria = object('bacteria', ObjectType.BACTERIA_LOW);
        const virus = object('virus', ObjectType.VIRUS_KILLER_LOW);
        const inactive = object('inactive', ObjectType.OBSTACLE, false);
        const release = vi.fn();
        const retained = retainFinalApproachPickups([coin, gene, jump, slide, bacteria, virus, inactive], release);

        expect(retained).toEqual([coin, gene]);
        expect(release.mock.calls.map(([item]) => item.id)).toEqual(['jump', 'slide', 'bacteria', 'virus']);
        expect(jump.active).toBe(false);
        expect(slide.active).toBe(false);
        expect(inactive.active).toBe(false);
    });

    it('rejects pending hazard spawns inside the final 250 m, but preserves pickups and endless mode', () => {
        expect(shouldDiscardFinalApproachSpawn(ObjectType.OBSTACLE_JUMP, -2800, 2600, GameMode.CLASSIC_3KM)).toBe(true);
        expect(shouldDiscardFinalApproachSpawn(ObjectType.BACTERIA_LOW, -2900, 2800, GameMode.CLASSIC_3KM)).toBe(true);
        expect(shouldDiscardFinalApproachSpawn(ObjectType.COIN, -2900, 2800, GameMode.CLASSIC_3KM)).toBe(false);
        expect(shouldDiscardFinalApproachSpawn(ObjectType.OBSTACLE_JUMP, -2900, 2800, GameMode.ENDLESS)).toBe(false);
    });

    it('classifies all supported pickup types explicitly', () => {
        expect(isFinalApproachPickup(ObjectType.COIN)).toBe(true);
        expect(isFinalApproachPickup(ObjectType.GENE)).toBe(true);
        expect(isFinalApproachPickup(ObjectType.DNA_HELIX)).toBe(true);
        expect(isFinalApproachPickup(ObjectType.SHIELD)).toBe(true);
        expect(isFinalApproachPickup(ObjectType.SPEED_BOOST)).toBe(true);
        expect(isFinalApproachPickup(ObjectType.MAGNET)).toBe(true);
        expect(isFinalApproachPickup(ObjectType.COMBAT)).toBe(false);
    });
});
