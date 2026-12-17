import { GameMode, type GameObject, type ObjectType } from '../../types';
import { WIN_DISTANCE } from '../../constants';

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

/** Reject late async chunk results that would place hazards in the final corridor. */
export function shouldDiscardFinalApproachSpawn(
    type: ObjectType,
    localZ: number,
    currentDistance: number,
    mode: GameMode,
): boolean {
    if (mode !== GameMode.CLASSIC_3KM || isFinalApproachPickup(type)) return false;
    if (!Number.isFinite(localZ) || !Number.isFinite(currentDistance)) return false;
    return currentDistance >= WIN_DISTANCE - 250 || -localZ >= WIN_DISTANCE - 250;
}
