import { describe, it, expect, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useGamePhysics } from '../../../components/World/hooks/useGamePhysics';
import { CollisionSystem } from '../../../core/physics/CollisionSystem';
import { useStore } from '../../../store';
import { GameObject, ObjectType } from '../../../types';

const worm = (x = 0): GameObject => ({
    id: 'w', type: ObjectType.GLOBUS_NORMAL, position: [x, 0, -100], active: true,
});

// Player falling onto the object's position
const check = (obj: GameObject, vy = -5) =>
    CollisionSystem.checkWithCCD(0, 0.7, 0, 0.8, 30, [obj], 100, 99.5, false, false, vy);

describe('worm trampoline', () => {
    it('triggers only in the player lane', () => {
        expect(check(worm()).trampolineObject).toBeTruthy();
        expect(check(worm(2)).trampolineObject).toBeFalsy();
    });

    it('does not damage the player after the bounce', () => {
        expect(check({ ...worm(), bounced: true }, 10).hit).toBe(false);
    });

    it('bounces the player through useGamePhysics, once', () => {
        const bonus = vi.fn();
        useStore.setState({ bacteriaJumpBonus: bonus });
        const { result } = renderHook(() => useGamePhysics());
        const player = result.current.physicsEngine.getPlayerPhysics();
        player.position.y = 0.8;
        player.previousPosition.y = 0.9;
        player.velocity.y = -2;
        player.isGrounded = false;
        const obj = worm();
        const distance = { current: 100 };

        for (let i = 0; i < 4; i++) {
            result.current.updatePhysics(1 / 60, [obj], distance, { current: 0 }, { current: 0 }, 10, false);
        }

        expect(obj.bounced).toBe(true);
        expect(obj.active).toBe(true);
        expect(player.velocity.y).toBeGreaterThan(0);
        expect(bonus).toHaveBeenCalledTimes(1);
    });
});
