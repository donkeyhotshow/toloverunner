/**
 * Unit tests for CollisionSystem
 */
import { describe, it, expect } from 'vitest';
import { CollisionSystem } from '../../../core/physics/CollisionSystem';
import { GameObject, ObjectType } from '../../../types';

describe('CollisionSystem', () => {
  it('detects collision with obstacle', () => {
    const obstacle: GameObject = {
      id: 'test-obstacle',
      type: ObjectType.OBSTACLE,
      position: [0, 0, 0],
      active: true
    };
    
    const collisionSystem = new CollisionSystem();
    const result = collisionSystem.checkSimple(0, 0, [obstacle], 0);
    expect(result.hit).toBe(true);
    expect(result.object?.id).toBe('test-obstacle');
  });

  it('ignores inactive objects', () => {
    const inactiveObstacle: GameObject = {
      id: 'inactive',
      type: ObjectType.OBSTACLE,
      position: [0, 0, 0],
      active: false
    };

    const collisionSystem = new CollisionSystem();
    const result = collisionSystem.checkSimple(0, 0, [inactiveObstacle], 0);
    expect(result.hit).toBe(false);
    expect(result.object).toBe(null);
  });

  it('ignores objects outside Z range', () => {
    const farObstacle: GameObject = {
      id: 'far',
      type: ObjectType.OBSTACLE,
      position: [0, 0, 10],
      active: true
    };

    const collisionSystem = new CollisionSystem();
    const result = collisionSystem.checkSimple(0, 0, [farObstacle], 0);
    expect(result.hit).toBe(false);
  });

  it('allows jumping over obstacles', () => {
    const obstacle: GameObject = {
      id: 'jumpable',
      type: ObjectType.OBSTACLE,
      position: [0, 0, 0],
      active: true
    };

    const collisionSystem = new CollisionSystem();
    const result = collisionSystem.checkSimple(0, 1.5, [obstacle], 0);
    expect(result.hit).toBe(false);
  });

  it('collects authored high pickups during a jump and low pickups during a slide', () => {
    const highPickup: GameObject = {
      id: 'high-pickup',
      type: ObjectType.COIN,
      position: [0, 1.18, 0],
      active: true
    };
    const lowPickup: GameObject = {
      id: 'low-pickup',
      type: ObjectType.COIN,
      position: [0, 0.38, 0],
      active: true
    };

    const system = new CollisionSystem();
    const highResult = system.checkSimple(0, 1.5, [highPickup], 0, 0, false, false);
    const lowResult = system.checkSimple(0, 0, [lowPickup], 0, 0, false, true);
    expect(highResult.pickupObjects?.map(item => item.id)).toEqual(['high-pickup']);
    expect(lowResult.pickupObjects?.map(item => item.id)).toEqual(['low-pickup']);
  });

  it('detects pickup collisions', () => {
    const pickup: GameObject = {
      id: 'pickup',
      type: ObjectType.COIN,
      position: [0, 0, 0],
      active: true
    };

    const collisionSystem = new CollisionSystem();
    const result = collisionSystem.checkSimple(0, 0, [pickup], 0);
    expect(result.hit).toBe(true);
    expect(result.object?.id).toBe('pickup');
  });

  it('uses explicit obstacle width for wide dodge barriers', () => {
    const barrier: GameObject = {
      id: 'wide-dodge',
      type: ObjectType.OBSTACLE_DODGE,
      position: [1.1, 0, 0],
      width: 2,
      active: true
    };

    const result = CollisionSystem.prototype.checkSimple.call(
      new CollisionSystem(),
      0,
      0,
      [barrier],
      0
    );
    expect(result.hit).toBe(true);
  });

  it('catches a fast Z crossing with CCD', () => {
    const obstacle: GameObject = {
      id: 'fast-crossing',
      type: ObjectType.OBSTACLE,
      position: [0, 0, -0.2],
      active: true
    };

    const result = CollisionSystem.checkWithCCD(
      0,
      0,
      0,
      0,
      45,
      [obstacle],
      0.8,
      -0.8
    );
    expect(result.hit).toBe(true);
    expect(result.object?.id).toBe('fast-crossing');
  });

  it('allows a slide under a high barrier but hits without slide', () => {
    const barrier: GameObject = {
      id: 'slide-barrier',
      type: ObjectType.OBSTACLE_SLIDE,
      position: [0, 2.2, 0],
      width: 1,
      active: true
    };

    const system = new CollisionSystem();
    expect(system.checkSimple(0, 0, [barrier], 0, 0, false, true).hit).toBe(false);
    expect(system.checkSimple(0, 0, [barrier], 0, 0, false, false).hit).toBe(true);
  });
});

it('retains a pickup and a hazard that overlap in one CCD step in either item order', () => {
  const coin: GameObject = { id: 'coin', type: ObjectType.COIN, position: [0, 0, -2], active: true };
  const blocker: GameObject = { id: 'blocker', type: ObjectType.OBSTACLE, position: [0, 0, -2], active: true };
  for (const objects of [[coin, blocker], [blocker, coin]]) {
    const hit = CollisionSystem.checkWithCCD(0, 0, 0, 0, 30, objects, 2, 0);
    expect(hit.obstacleObject?.id).toBe('blocker');
    expect(hit.pickupObjects?.map(x => x.id)).toEqual(['coin']);
  }
});


it('keeps returned CCD pickup results independent across subsequent calls', () => {
  const firstCoin: GameObject = { id: 'first-coin', type: ObjectType.COIN, position: [0, 0, -2], active: true };
  const secondCoin: GameObject = { id: 'second-coin', type: ObjectType.COIN, position: [0, 0, -2], active: true };

  const first = CollisionSystem.checkWithCCD(0, 0, 0, 0, 30, [firstCoin], 2, 0);
  const second = CollisionSystem.checkWithCCD(0, 0, 0, 0, 30, [secondCoin], 2, 0);

  expect(first.pickupObjects?.map(item => item.id)).toEqual(['first-coin']);
  expect(second.pickupObjects?.map(item => item.id)).toEqual(['second-coin']);
});
