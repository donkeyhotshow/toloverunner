import type { GameObject, ObjectType } from '../../types';

const PICKUP_TYPES = new Set<ObjectType>([
    ObjectType.COIN,
    ObjectType.GENE,
    ObjectType.DNA_HELIX,
    ObjectType.SHIELD,
    ObjectType.SPEED_BOOST,
    ObjectType.MAGNET,
]);

/** Only pickups remain interactive during the Classic finish corridor. */
export function isFinalApproachPickup(type: ObjectType): boolean {
    return PICKUP_TYPES.has(type);
}

/**
 * Release every active hazard/enemy and retain only pickups.
 * The release callback must return objects to the owning pool.
 */
export function retainFinalApproachPickups(
    objects: readonly GameObject[],
    release: (object: GameObject) => void,
): GameObject[] {
    const retained: GameObject[] = [];
    for (const object of objects) {
        if (!object.active) continue;
        if (isFinalApproachPickup(object.type)) {
            retained.push(object);
        } else {
            object.active = false;
            release(object);
        }
    }
    return retained;
}
