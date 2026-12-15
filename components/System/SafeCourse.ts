import { LANE_WIDTH } from '../../constants';

// Keep a continuous ground route through dense authored patterns. The route can
// change by only one lane after each 120m sector, with both lanes clear for 32m.
const SECTOR_LENGTH = 120;
const SWITCH_LENGTH = 32;
const ROUTE = [0, -1, 0, 1] as const;

export function safeLanes(distance: number, laneLimit: number, routeOffset: number): number[] {
    if (laneLimit === 0) return [0];
    const sector = Math.floor(Math.max(0, distance) / SECTOR_LENGTH);
    const step = (routeOffset + sector) % ROUTE.length;
    const current = ROUTE[step] ?? 0;
    if (sector === 0 || distance - sector * SECTOR_LENGTH >= SWITCH_LENGTH) return [current];
    return [ROUTE[(step + ROUTE.length - 1) % ROUTE.length] ?? 0, current];
}

export function entersSafeLane(lane: number, width: number, distance: number, laneLimit: number, routeOffset: number) {
    const clearance = Math.max(1.1, width / 2 + 0.55);
    return safeLanes(distance, laneLimit, routeOffset).some(safe => Math.abs(safe - lane) * LANE_WIDTH < clearance);
}
