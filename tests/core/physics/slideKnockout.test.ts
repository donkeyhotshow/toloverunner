import { describe, expect, it } from 'vitest';
import { ObjectType } from '../../../types';
import { canKnockOutWithSlide } from '../../../core/physics/slideKnockout';
import { gameObjectPool } from '../../../components/World/SharedPool';

describe('slide knockout', () => {
    it('only defeats the small weak bacterium with an actual grounded slide', () => {
        expect(canKnockOutWithSlide(ObjectType.BACTERIA_HAPPY, true, true)).toBe(true);
        expect(canKnockOutWithSlide(ObjectType.BACTERIA_HAPPY, false, true)).toBe(false);
        expect(canKnockOutWithSlide(ObjectType.BACTERIA_HAPPY, true, false)).toBe(false);
        for (const type of [ObjectType.BACTERIA_LOW, ObjectType.BACTERIA_WALL, ObjectType.OBSTACLE_SLIDE, ObjectType.OBSTACLE_DODGE, ObjectType.VIRUS_KILLER_LOW]) {
            expect(canKnockOutWithSlide(type, true, true)).toBe(false);
        }
    });

    it('clears completed pickup animation when the same pooled object is reused', () => {
        const pickup = gameObjectPool.acquire();
        pickup.collecting = -0.01;
        pickup.active = false;
        gameObjectPool.release(pickup);
        const reused = gameObjectPool.acquire();
        expect(reused).toBe(pickup);
        expect(reused.collecting).toBeUndefined();
        gameObjectPool.release(reused);
    });
});
