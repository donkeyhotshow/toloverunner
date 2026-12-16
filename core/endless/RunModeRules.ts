import { GameMode } from '../../types';

export function shouldFinishRunAtDistance(mode: GameMode, distance: number, finishDistance: number): boolean {
    if (mode !== GameMode.CLASSIC_3KM) return false;
    if (!Number.isFinite(distance) || !Number.isFinite(finishDistance)) return false;
    return distance >= Math.max(0, finishDistance);
}
