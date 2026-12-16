import { GameMode } from '../../types';

/** Distance-based completion belongs only to the fixed Classic run. */
export function reachesDistanceFinish(mode: GameMode, distance: number, targetDistance: number): boolean {
    return mode === GameMode.CLASSIC_3KM && Number.isFinite(distance) && distance >= targetDistance;
}
