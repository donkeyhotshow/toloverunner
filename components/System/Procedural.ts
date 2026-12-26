/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Procedural - PATTERN BASED SYSTEM (Gold Master)
 * Uses predefined patterns for better gameplay flow.
 */
import { RUNNER_HAZARDS } from '../../core/physics/runnerHazards';
import { BiomeType } from '../../types';
import { LANE_WIDTH } from '../../constants';
import { PATTERNS, PATTERN_ITEM_Y_OFFSETS, PatternDef, PatternDifficulty, TYPE_MAP_KEYS, POWERUP_POOL, type PatternItem } from './PatternDefinitions';
import { LIVE_ROAD_CHUNKS } from './LevelSegmentChunks';
import { CurveHelper } from '../../core/utils/CurveHelper';

import { COIN_HAZARD_BUFFER, COIN_MIN_SPACING, coinTrailLane, entersSafeLane } from './SafeCourse';
import { INTRO_END, INTRO_LESSONS } from './IntroCourse';
import { calculateEndlessDifficulty, calculatePatternDifficultyWeights } from '../../core/endless/EndlessDifficultyDirector';
import { endlessPerformanceTracker } from '../../core/endless/EndlessPerformanceTracker';

// At the maximum effective speed (45 m/s), 38m leaves ~0.84s between
// obstacle waves while allowing the harder patterns to demand faster actions.
export const MIN_WAVE_GAP = 38;
const LATER_MICROBES = ['OBSTACLE_JUMP', 'BACTERIA_HAPPY', 'OBSTACLE_SLIDE', 'OBSTACLE_DODGE'] as const;
const PROFILE = {
    OBSTACLE_JUMP: RUNNER_HAZARDS.jump,
    OBSTACLE_SLIDE: RUNNER_HAZARDS.slide,
    OBSTACLE_DODGE: RUNNER_HAZARDS.dodge,
    BACTERIA_HAPPY: RUNNER_HAZARDS.weak,
    GLOBUS_VULGARIS: { width: 2.2, height: 1.5 },
    GLOBUS_IRRITATUS: { width: 2.4, height: 1.6 },
    VERMIS_ELECTRICUS: { width: 1.8, height: 1.2 },
    VERMIS_OSCILLANS: { width: 1.5, height: 1.2 },
} as const;

class SimpleRNG {
    private seed: number;

    constructor(seedStr: string) {
        let h = 0x811c9dc5;
        for (let i = 0; i < seedStr.length; i++) {
            h ^= seedStr.charCodeAt(i);
            h = Math.imul(h, 0x01000193);
        }
        this.seed = h >>> 0;
    }

    random(): number {
        let t = this.seed += 0x6D2B79F5;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
}

/** Resolve the authored vertical placement used by the live object buffer. */
const MIN_COIN_BASE_Y = 0.35;

export function getPatternItemBaseY(type: string, item: Pick<PatternItem, 'yOffset'>, isHazard: boolean): number {
    if (isHazard) return 0;
    if (type === 'COIN') return Math.max(item.yOffset ?? PATTERN_ITEM_Y_OFFSETS.COIN_DEFAULT, MIN_COIN_BASE_Y);
    return item.yOffset ?? PATTERN_ITEM_Y_OFFSETS.PICKUP_DEFAULT;
}

function colorToInt(hex: string | undefined): number {
    if (!hex) return 0xff0000;
    return parseInt(hex.replace('#', ''), 16);
}

export class ProceduralSystem {
    private generator: SimpleRNG;
    private routeOffset = 0;
    private lastWaveDistance = -Infinity;
    private distanceOffset = 0;
    private recentPatternIds: string[] = [];
    private powerupSpawnBonus = 0;
    private obstacleWaveStartDistance = Number.POSITIVE_INFINITY;
    private obstacleWaveEndDistance = 0;
    private obstacleWaveIntensity = 0;
    private callback: ((data: Float32Array) => void) | null = null;

    // Track distance to adjust difficulty

    constructor(seed: string) {
        this.generator = new SimpleRNG(seed);
        this.routeOffset = Math.floor(this.generator.random() * 4);
    }

    init(seed: string) {
        this.lastWaveDistance = -Infinity;
        this.distanceOffset = 0;
        this.recentPatternIds = [];
        this.obstacleWaveStartDistance = Number.POSITIVE_INFINITY;
        this.obstacleWaveEndDistance = 0;
        this.obstacleWaveIntensity = 0;
        this.generator = new SimpleRNG(seed);
        this.routeOffset = Math.floor(this.generator.random() * 4);
    }

    setCallback(cb: ((data: Float32Array) => void) | null) {
        this.callback = cb;
    }

    shiftOrigin(offset: number): void {
        if (Number.isFinite(offset) && offset > 0) this.distanceOffset += offset;
    }

    setPowerupSpawnBonus(bonus: number): void {
        this.powerupSpawnBonus = Number.isFinite(bonus) ? Math.max(0, Math.min(0.025, bonus)) : 0;
    }

    /** Schedule a temporary difficulty pulse for chunks generated after the event begins. */
    triggerObstacleWave(startDistance: number, durationMeters: number, intensity: number): void {
        if (!Number.isFinite(startDistance) || !Number.isFinite(durationMeters) || durationMeters <= 0) return;
        this.obstacleWaveStartDistance = Math.max(0, startDistance);
        this.obstacleWaveEndDistance = this.obstacleWaveStartDistance + Math.max(1, durationMeters);
        this.obstacleWaveIntensity = Math.max(0, Math.min(1, Number.isFinite(intensity) ? intensity : 0));
    }

    /** Exposed for deterministic regression tests and diagnostics. */
    getObstacleWaveIntensityAt(distance: number): number {
        return Number.isFinite(distance) && distance >= this.obstacleWaveStartDistance && distance <= this.obstacleWaveEndDistance
            ? this.obstacleWaveIntensity
            : 0;
    }

    /**
     * Определяет плавные вероятности сложностей по пройденной дистанции.
     * Easy → Medium → Hard нарастают непрерывно, без резких скачков.
     */
    private getDifficultyProbabilities(dist: number) {
        const state = calculateEndlessDifficulty(dist, endlessPerformanceTracker.getSample());
        const eventPressure = this.getObstacleWaveIntensityAt(dist) * 0.25;
        return calculatePatternDifficultyWeights(dist, state.intensity, eventPressure);
    }

    /** Mirroring keeps the authored lesson visible without blocking the reserved lane. */
    introLessonLane(distance: number, preferred: number, width = 1.55, laneLimit = 1): number {
        return entersSafeLane(preferred, width, distance, laneLimit, this.routeOffset) ? -preferred : preferred;
    }

    private rememberPattern(id: string): void {
        this.recentPatternIds.push(id);
        if (this.recentPatternIds.length > 8) this.recentPatternIds.shift();
    }

    private chooseWithoutRecent<T extends { id: string }>(candidates: T[], biome?: BiomeType): T | undefined {
        if (candidates.length === 0) return undefined;
        const fresh = candidates.filter(pattern => !this.recentPatternIds.includes(pattern.id));
        const pool = fresh.length > 0 ? fresh : candidates;
        const affinity: Record<BiomeType, string[]> = {
            [BiomeType.FALLOPIAN_TUBE]: ['tunnel', 'vertical', 'slide'],
            [BiomeType.BIO_JUNGLE]: ['zigzag', 'wave', 'slalom'],
            [BiomeType.VEIN_TUNNEL]: ['dodge', 'gauntlet', 'tunnel'],
            [BiomeType.EGG_ZONE]: ['coin', 'open', 'reward'],
            [BiomeType.SPERM_DUCT]: ['jump', 'staircase', 'speed'],
            [BiomeType.OVARY_CORRIDOR]: ['split', 'choice', 'zigzag'],
            [BiomeType.FALLOPIAN_EXPRESS]: ['hard', 'gauntlet', 'wave'],
            [BiomeType.IMMUNE_SYSTEM]: ['dodge', 'slide', 'hard'],
        };
        const preferred = affinity[biome ?? BiomeType.FALLOPIAN_TUBE] ?? [];
        const weights = pool.map(pattern => {
            const biomeWeight = preferred.some(keyword => pattern.id.includes(keyword)) ? 2.5 : 1;
            // Worm archetypes are authored encounters, not filler hazards. Give
            // their dedicated patterns enough selection weight to appear in
            // ordinary runs instead of remaining effectively unreachable.
            const encounterWeight = /^(worm|vermis)_/.test(pattern.id) ? 5 : 1;
            return biomeWeight * encounterWeight;
        });
        const total = weights.reduce((sum, weight) => sum + weight, 0);
        let roll = this.generator.random() * total;
        let selected = pool[pool.length - 1];
        for (let i = 0; i < pool.length; i++) {
            roll -= weights[i] ?? 1;
            if (roll <= 0) { selected = pool[i]; break; }
        }
        if (selected) this.rememberPattern(selected.id);
        return selected;
    }

    private selectPattern(distance: number, biome: BiomeType): PatternDef {
        const probs = this.getDifficultyProbabilities(distance);
        const r = this.generator.random();

        let targetDifficulty = PatternDifficulty.EASY;
        if (r < probs.easy) targetDifficulty = PatternDifficulty.EASY;
        else if (r < probs.easy + probs.med) targetDifficulty = PatternDifficulty.MEDIUM;
        else if (r < probs.easy + probs.med + probs.hard) targetDifficulty = PatternDifficulty.HARD;
        else targetDifficulty = PatternDifficulty.INSANE;

        // Filter patterns by difficulty
        const available = PATTERNS.filter(p => p.difficulty === targetDifficulty && p.id !== 'proto_run_intro');

        // Fallback if no patterns for diff (shouldn't happen)
        if (available.length === 0) {
            const fallback = PATTERNS[0];
            if (!fallback) {
                return { id: 'fallback-easy', difficulty: PatternDifficulty.EASY, length: 20, items: [] };
            }
            return fallback;
        }

        const fallback = targetDifficulty === PatternDifficulty.INSANE ? PATTERNS.filter(p => p.difficulty === PatternDifficulty.HARD) : PATTERNS.filter(p => p.difficulty === PatternDifficulty.EASY);
        const selected = this.chooseWithoutRecent(available.length > 0 ? available : fallback, biome);
        return selected ?? { id: 'fallback-default', difficulty: PatternDifficulty.EASY, length: 20, items: [] };
    }

    /** Выбор целого куска дороги (как в Subway Surfers) — один сегмент целиком */
    private selectRoadChunk(distance: number, biome: BiomeType): PatternDef | null {
        const probs = this.getDifficultyProbabilities(distance);
        const r = this.generator.random();

        let targetDifficulty = PatternDifficulty.EASY;
        if (r < probs.easy) targetDifficulty = PatternDifficulty.EASY;
        else if (r < probs.easy + probs.med) targetDifficulty = PatternDifficulty.MEDIUM;
        else targetDifficulty = PatternDifficulty.HARD;

        const available = LIVE_ROAD_CHUNKS.filter(c => c.difficulty === targetDifficulty);
        if (available.length === 0) return null;

        return this.chooseWithoutRecent(available, biome) ?? null;
    }

    requestChunk(startZ: number, count: number, laneCount: number, biome: BiomeType) {
        // Each logical "chunk" is CHUNK_UNIT_SIZE world-units long.
        // count is the number of chunks requested by the caller (e.g. 45 on first load, 15 on refill).
        // We generate content to cover count × CHUNK_UNIT_SIZE world units.
        const CHUNK_UNIT_SIZE = 20; // matches TrackSystem.CHUNK_SIZE
        const BATCH_LENGTH = Math.max(100, count * CHUNK_UNIT_SIZE);

        // Buffer: up to 400 objects (generous cap to avoid per-frame overflow on large batches)
        const MAX_OBJECTS = 400;
        const maxFloats = MAX_OBJECTS * 7; // type, x, y, z, color, height, width
        const buffer = new Float32Array(maxFloats);
        let offset = 0;

        const pushObj = (type: number, x: number, y: number, z: number, colorStr?: string, height: number = 1, width: number = 1) => {
            if (offset + 7 > maxFloats) return;
            buffer[offset++] = type;
            buffer[offset++] = x;
            buffer[offset++] = y;
            buffer[offset++] = z;
            buffer[offset++] = colorToInt(colorStr);
            buffer[offset++] = height;
            buffer[offset++] = width;
        };

        // Current generation pointer within this batch (integer steps for stability)
        const laneLimit = Math.max(0, Math.floor((laneCount - 1) / 2));
        let currentZ = Math.round(startZ / 2) * 2; // snap to 2-unit grid for stability
        const batchStartZ = currentZ;
        const targetZ = currentZ - BATCH_LENGTH;
        const coinPositions: number[] = [];

        // Keep adding patterns until we cover the batch length
        // Prefer whole road chunks for clearer prototype flow
        const USE_CHUNK_PROB = 0.35;

        while (currentZ > targetZ) {
            const useChunk = this.generator.random() < USE_CHUNK_PROB && LIVE_ROAD_CHUNKS.length > 0;
            const distance = Math.max(0, -currentZ + this.distanceOffset);
            const isIntro = distance < INTRO_END;
            const pattern = isIntro ? PATTERNS[0] : useChunk ? this.selectRoadChunk(distance, biome) : this.selectPattern(distance, biome);

            if (!pattern || pattern.items.length === 0) {
                const fillerType = TYPE_MAP_KEYS.GENE;
                pushObj(fillerType, (Math.floor(this.generator.random() * (laneLimit * 2 + 1)) - laneLimit) * LANE_WIDTH, 0.5, currentZ - 5, '#444444', 0.5, 0.5);
                
                currentZ -= 20;
                currentZ = Math.floor(currentZ);
                continue;
            }

            [...pattern.items].sort((a, b) => a.zOffset - b.zOffset).forEach(item => {
                // Authored legacy rows use generic obstacle IDs. Resolve them
                // before clearance/placement; never swap art and rules after generation.
                if (Math.abs(item.lane) > laneLimit) return;
                let lane = item.lane;
                const z = (isIntro ? 0 : currentZ) - item.zOffset;
                if (z <= targetZ || z > batchStartZ) return;
                let type = item.type;
                if (type === 'OBSTACLE') {
                    const varied = Math.imul(Math.floor(-z + this.distanceOffset) + 5 * lane, 0x9e3779b1) >>> 0;
                    type = LATER_MICROBES[(varied >>> 29) % LATER_MICROBES.length] ?? 'OBSTACLE_JUMP';
                } else if (type === 'JUMP_BAR') {
                    type = 'OBSTACLE_JUMP';
                }
                const typeId = TYPE_MAP_KEYS[type];
                const hazard = PROFILE[type as keyof typeof PROFILE];
                const width = hazard?.width ?? item.width ?? 1;
                if (hazard) {
                    if (-z + this.distanceOffset < 24) return;
                    if (isIntro) lane = this.introLessonLane(-z, lane, width, laneLimit);
                    if (pattern.difficulty !== PatternDifficulty.INSANE && entersSafeLane(lane, width, -z + this.distanceOffset, laneLimit, this.routeOffset)) {
                        const isWormEncounter = type === 'GLOBUS_VULGARIS'
                            || type === 'GLOBUS_IRRITATUS'
                            || type === 'VERMIS_ELECTRICUS'
                            || type === 'VERMIS_OSCILLANS';
                        if (!isWormEncounter) return;

                        // Keep the protected route clear without silently
                        // deleting authored worm encounters: move the worm to
                        // the nearest non-safe lane when its authored lane is reserved.
                        const alternativeLane = Array.from({ length: laneLimit * 2 + 1 }, (_, index) => index - laneLimit)
                            .filter(candidate => !entersSafeLane(candidate, width, -z + this.distanceOffset, laneLimit, this.routeOffset))
                            .sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane))[0];
                        if (alternativeLane === undefined) return;
                        lane = alternativeLane;
                    }
                    if (!isIntro) {
                        const at = -z + this.distanceOffset;
                        const gap = at - this.lastWaveDistance;
                        const requiredGap = Math.max(MIN_WAVE_GAP, calculateEndlessDifficulty(at, endlessPerformanceTracker.getSample()).minimumWaveGap);
                        if (gap !== 0 && gap < requiredGap) return;
                        this.lastWaveDistance = at;
                    }
                }
                if (type === 'COIN') {
                    // Leave half a spacing at batch seams so two independent chunks cannot stack rings.
                    if (z > batchStartZ - COIN_MIN_SPACING * .5 || z < targetZ + COIN_MIN_SPACING * .5) return;
                    if (coinPositions.some(other => Math.abs(other - z) < COIN_MIN_SPACING)) return;
                    if (isIntro && !item.lessonGuide && INTRO_LESSONS.some(lesson => lesson.kind !== 'knockout' && Math.abs(lesson.at + z) <= 7)) return;
                    const guide = isIntro ? INTRO_LESSONS.find(lesson => lesson.kind === item.lessonGuide) : undefined;
                    const trail = guide ? this.introLessonLane(guide.at, guide.lane, PROFILE[guide.type].width, laneLimit)
                        : isIntro && -z < 82 ? lane : coinTrailLane(-z + this.distanceOffset, laneLimit, this.routeOffset);
                    if (trail === undefined) return;
                    lane = trail;
                    coinPositions.push(z);
                }

                const curve = CurveHelper.getCurveAt(z);
                const x = curve.x + lane * LANE_WIDTH;
                const baseY = getPatternItemBaseY(type, item, Boolean(hazard));
                const y = curve.y + baseY;
                const height = hazard?.height ?? item.height ?? 1;
                const color = item.color;

                if (!isIntro && item.type === 'COIN' && this.generator.random() < 0.02 + this.powerupSpawnBonus) {
                    const pRoll = this.generator.random();
                    let cumulative = 0;
                    for (const p of POWERUP_POOL) {
                        cumulative += p.weight;
                        if (pRoll < cumulative) {
                            const pId = TYPE_MAP_KEYS[p.type];
                            if (pId) pushObj(pId, x, 0.6, z, p.color, 1, 1);
                            return;
                        }
                    }
                }

                pushObj(typeId, x, y, z, color, height, width);
            });

            currentZ = isIntro ? Math.max(targetZ, -INTRO_END) : currentZ - pattern.length;
            const varyDist = useChunk || isIntro ? 0 : (this.generator.random() * 5);
            currentZ -= varyDist;
            
            currentZ = Math.floor(currentZ);
        }

        // Pattern seams can overlap authored items with different segment lengths.
        // Validate the completed batch, not only each pattern in isolation, so a
        // coin from one segment cannot be placed inside a hazard from its neighbour.
        const hazards: Array<{ type: number; x: number; z: number }> = [];
        for (let i = 0; i < offset; i += 7) {
            const type = buffer[i] ?? -1;
            if (type >= TYPE_MAP_KEYS.OBSTACLE_JUMP && type <= TYPE_MAP_KEYS.VERMIS_OSCILLANS) {
                hazards.push({ type, x: buffer[i + 1] ?? 0, z: buffer[i + 3] ?? 0 });
            }
        }

        const finalBuffer = new Float32Array(offset);
        let finalOffset = 0;
        for (let i = 0; i < offset; i += 7) {
            const type = buffer[i] ?? -1;
            const x = buffer[i + 1] ?? 0;
            const y = buffer[i + 2] ?? 0;
            const z = buffer[i + 3] ?? 0;
            if (type === TYPE_MAP_KEYS.COIN) {
                const blocked = hazards.some(hazard => {
                    if (Math.abs(hazard.x - x) > 0.001 || Math.abs(hazard.z - z) > COIN_HAZARD_BUFFER) return false;
                    const jumpReward = hazard.type === TYPE_MAP_KEYS.OBSTACLE_JUMP && y >= 1.1;
                    const slideReward = hazard.type === TYPE_MAP_KEYS.OBSTACLE_SLIDE && y <= 0.38;
                    return !jumpReward && !slideReward;
                });
                if (blocked) continue;
            }
            finalBuffer.set(buffer.subarray(i, i + 7), finalOffset);
            finalOffset += 7;
        }

        if (this.callback) {
            this.callback(finalBuffer.slice(0, finalOffset));
        }
    }

    requestPatternChunk() { }
    generatePatternObjects(): Float32Array | null { return null; }
    terminate() { }
}
