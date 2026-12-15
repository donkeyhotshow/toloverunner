/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Procedural - PATTERN BASED SYSTEM (Gold Master)
 * Uses predefined patterns for better gameplay flow.
 */
import { RUNNER_HAZARDS } from '../../core/physics/runnerHazards';
import { WEAK_BACTERIUM } from '../../core/physics/slideKnockout';
import { BiomeType } from '../../types';
import { LANE_WIDTH, BIOME_CONFIG } from '../../constants';
import { PATTERNS, PatternDef, PatternDifficulty, TYPE_MAP_KEYS, POWERUP_POOL, ROAD_CHUNKS } from './PatternDefinitions';
import { CurveHelper } from '../../core/utils/CurveHelper';

import { entersSafeLane, safeLanes } from './SafeCourse';

const HAZARDS = new Set(['OBSTACLE', 'JUMP_BAR', 'OBSTACLE_JUMP', 'OBSTACLE_SLIDE', 'OBSTACLE_DODGE', 'BACTERIA_HAPPY']);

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

function colorToInt(hex: string | undefined): number {
    if (!hex) return 0xff0000;
    return parseInt(hex.replace('#', ''), 16);
}

export class ProceduralSystem {
    private generator: SimpleRNG;
    private routeOffset = 0;
    private callback: ((data: Float32Array) => void) | null = null;

    // Track distance to adjust difficulty
    private totalGeneratedDistance = 0;

    constructor(seed: string) {
        this.generator = new SimpleRNG(seed);
        this.routeOffset = Math.floor(this.generator.random() * 4);
    }

    init(seed: string) {
        this.generator = new SimpleRNG(seed);
        this.routeOffset = Math.floor(this.generator.random() * 4);
        this.totalGeneratedDistance = 0;
    }

    setCallback(cb: ((data: Float32Array) => void) | null) {
        this.callback = cb;
    }

    /**
     * Определяет плавные вероятности сложностей по пройденной дистанции.
     * Easy → Medium → Hard нарастают непрерывно, без резких скачков.
     */
     private getDifficultyProbabilities(dist: number) {
         const t = Math.max(0, Math.min(1, dist / 1400)); // 0..1 on first ~1400 m (gentler ramp)
         const ease = t * t * (3 - 2 * t); // smoothstep

         // В начале: easy=1, med=0, hard=0
         // К 1000м: easy≈0.1, med≈0.4, hard≈0.5 (как в старой таблице)
         const hardBase = 0.5 * ease;
         const easyBase = 1.0 - 0.9 * ease;
         let medBase = 1.0 - easyBase - hardBase;
         if (medBase < 0) medBase = 0;

         // Alternate intense and recovery stretches. A common multiplier
         // would vanish during normalization and have no effect.
         const wave = Math.sin((2 * Math.PI * dist) / 540) * 0.22 * ease;
         const easy = Math.max(0.001, easyBase + wave);
         const med = Math.max(0.001, medBase - wave * 0.25);
         const hard = Math.max(0.001, hardBase - wave * 0.75);

         const sum = easy + med + hard;
         return { easy: easy / sum, med: med / sum, hard: hard / sum };
     }

    /** Mirroring keeps the authored lesson visible without blocking the reserved lane. */
    introLessonLane(distance: number, preferred: number, width = 1.55, laneLimit = 1): number {
        return entersSafeLane(preferred, width, distance, laneLimit, this.routeOffset) ? -preferred : preferred;
    }

    private selectPattern(distance: number): PatternDef {
        const probs = this.getDifficultyProbabilities(distance);
        const r = this.generator.random();

        let targetDifficulty = PatternDifficulty.EASY;
        if (r < probs.easy) targetDifficulty = PatternDifficulty.EASY;
        else if (r < probs.easy + probs.med) targetDifficulty = PatternDifficulty.MEDIUM;
        else targetDifficulty = PatternDifficulty.HARD;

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

        const idx = Math.floor(this.generator.random() * available.length);
        const selected = available[idx];
        return selected ?? available[0] ?? PATTERNS[0] ?? { id: 'fallback-default', difficulty: PatternDifficulty.EASY, length: 20, items: [] };
    }

    /** Выбор целого куска дороги (как в Subway Surfers) — один сегмент целиком */
    private selectRoadChunk(distance: number): PatternDef | null {
        const probs = this.getDifficultyProbabilities(distance);
        const r = this.generator.random();

        let targetDifficulty = PatternDifficulty.EASY;
        if (r < probs.easy) targetDifficulty = PatternDifficulty.EASY;
        else if (r < probs.easy + probs.med) targetDifficulty = PatternDifficulty.MEDIUM;
        else targetDifficulty = PatternDifficulty.HARD;

        const available = ROAD_CHUNKS.filter(c => c.difficulty === targetDifficulty);
        if (available.length === 0) return null;

        const idx = Math.floor(this.generator.random() * available.length);
        return available[idx] ?? null;
    }

    requestChunk(startZ: number, count: number, laneCount: number, _biome: BiomeType) {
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
        const targetZ = currentZ - BATCH_LENGTH;

        // Keep adding patterns until we cover the batch length
        // Prefer whole road chunks for clearer prototype flow
        const USE_CHUNK_PROB = 0.7;

        while (currentZ > targetZ) {
            const useChunk = this.generator.random() < USE_CHUNK_PROB && ROAD_CHUNKS.length > 0;
            const firstPattern = this.totalGeneratedDistance === 0 && currentZ === 0;
            const distance = this.totalGeneratedDistance + Math.max(0, Math.round(startZ / 2) * 2 - currentZ);
            const pattern = firstPattern ? PATTERNS[0] : useChunk ? this.selectRoadChunk(distance) : this.selectPattern(distance);
            const isIntro = firstPattern && pattern?.id === 'proto_run_intro';

            if (!pattern || pattern.items.length === 0) {
                const fillerType = TYPE_MAP_KEYS.GENE;
                pushObj(fillerType, (Math.floor(this.generator.random() * (laneLimit * 2 + 1)) - laneLimit) * LANE_WIDTH, 0.5, currentZ - 5, '#444444', 0.5, 0.5);
                
                currentZ -= 20;
                currentZ = Math.floor(currentZ);
                continue;
            }

            pattern.items.forEach(item => {
                const typeId = TYPE_MAP_KEYS[item.type] || 0;
                // Drop former outer-lane entries rather than piling them on the inner lanes.
                if (Math.abs(item.lane) > laneLimit) return;
                let lane = item.lane;
                const z = currentZ - item.zOffset;
                const hazard = item.type === 'OBSTACLE_JUMP' ? RUNNER_HAZARDS.jump
                    : item.type === 'OBSTACLE_SLIDE' ? RUNNER_HAZARDS.slide
                    : item.type === 'OBSTACLE_DODGE' ? RUNNER_HAZARDS.dodge
                    : item.type === 'BACTERIA_HAPPY' ? WEAK_BACTERIUM : undefined;
                const width = item.width ?? hazard?.width ?? 1;
                if (z <= targetZ) return;
                if (HAZARDS.has(item.type)) {
                    if (-z < 24) return;
                    if (isIntro) lane = this.introLessonLane(-z, lane, width, laneLimit);
                    if (entersSafeLane(lane, width, -z, laneLimit, this.routeOffset)) return;
                }
                
                // Intro rewards trace the safe path, not the foreground of the next obstacle.
                if (isIntro && item.type === 'COIN' && item.zOffset >= 24) {
                    lane = safeLanes(-z, laneLimit, this.routeOffset).at(-1) ?? 0;
                }
                const curve = CurveHelper.getCurveAt(z);
                const x = curve.x + lane * LANE_WIDTH;
                const isSpecial = typeId === TYPE_MAP_KEYS.OBSTACLE_JUMP || typeId === TYPE_MAP_KEYS.OBSTACLE_SLIDE || typeId === TYPE_MAP_KEYS.OBSTACLE_DODGE;
                const baseY = item.yOffset ?? (item.type === 'BACTERIA_HAPPY' ? WEAK_BACTERIUM.height / 2 : isSpecial ? 0 : typeId === TYPE_MAP_KEYS.OBSTACLE ? 0.7 : 0.5);
                const y = curve.y + baseY;
                
                const height = item.height ?? hazard?.height ?? 1;
                let color = item.color ?? (item.type === 'BACTERIA_HAPPY' ? WEAK_BACTERIUM.color : undefined);

                if (typeId === TYPE_MAP_KEYS.OBSTACLE && !color) {
                    const cfg = BIOME_CONFIG[_biome];
                    const cRoll = this.generator.random();
                    color = cRoll < 0.5 ? cfg.glowColor : (cRoll < 0.85 ? cfg.wallColor : cfg.accentColor);
                }

                if (!isIntro && item.type === 'COIN' && this.generator.random() < 0.02) {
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

            currentZ -= pattern.length;
            const varyDist = useChunk || isIntro ? 0 : (this.generator.random() * 5);
            currentZ -= varyDist;
            
            currentZ = Math.floor(currentZ);
        }

        this.totalGeneratedDistance += BATCH_LENGTH;

        const finalBuffer = buffer.slice(0, offset);
        if (this.callback) {
            this.callback(finalBuffer);
        }
    }

    requestPatternChunk() { }
    generatePatternObjects(): Float32Array | null { return null; }
    terminate() { }
}
