/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Bridges the authored LevelSegment catalogue (core/level-generation) into the live
 * ProceduralSystem. Segments become ordinary road chunks, so every guard that already
 * protects generated content (intro lessons, reserved safe lane, minimum wave gap,
 * coin/hazard clearance, final-approach filtering) applies to them unchanged.
 */
import { ExtendedObstacleType } from '../../core/level-generation/LevelObjectTypes';
import {
    LEVEL_PATTERNS,
    PatternDifficulty as SegmentDifficulty,
    VerticalLevel,
    type LevelSegment,
    type PatternElement,
} from '../../core/level-generation/LevelPatternLibrary';
import { segmentHasSafeRoute } from '../../core/level-generation/patternReachability';
import { PatternDifficulty, PATTERN_ITEM_Y_OFFSETS, ROAD_CHUNKS, type PatternDef, type PatternItem } from './PatternDefinitions';

type RuntimeType = PatternItem['type'];

const PICKUPS: Record<string, RuntimeType> = {
    coin: 'COIN',
    crystal: 'GENE',
    magnet: 'MAGNET',
    shield: 'SHIELD',
};

/** Hazards with a first-class runtime profile keep their identity. */
const WORMS = new Set<string>([
    ExtendedObstacleType.GLOBUS_VULGARIS,
    ExtendedObstacleType.GLOBUS_IRRITATUS,
    ExtendedObstacleType.VERMIS_ELECTRICUS,
    ExtendedObstacleType.VERMIS_OSCILLANS,
]);

/** Soft, rammable microbes map to the weak bacterium; everything else that blocks a lane is a wall. */
const WEAK = new Set<string>([
    ExtendedObstacleType.COCCUS_SIMPLEX,
    ExtendedObstacleType.BACTERIUM_FELIX,
    ExtendedObstacleType.BACTERIUM_SPORE,
]);

/**
 * Maps a catalogue element to a runtime type. The mapping never turns a lane that
 * patternReachability treats as escapable (jump / slide / worm) into a harder one, and
 * never turns a blocker into something that cannot block.
 */
export function runtimeTypeFor(element: PatternElement): RuntimeType {
    const pickup = PICKUPS[String(element.type)];
    if (pickup) return pickup;
    if (element.yLevel === VerticalLevel.HI) return 'OBSTACLE_JUMP';
    if (element.yLevel === VerticalLevel.LOW) return 'OBSTACLE_SLIDE';
    const type = String(element.type);
    if (type === ExtendedObstacleType.JUMP_ONLY || type === ExtendedObstacleType.MEMBRANA_SIMPLEX) return 'OBSTACLE_JUMP';
    if (type === ExtendedObstacleType.SLIDE_ONLY) return 'OBSTACLE_SLIDE';
    if (type === ExtendedObstacleType.GLOBUS_MAXIMUS) return 'GLOBUS_IRRITATUS';
    if (WORMS.has(type)) return type as RuntimeType;
    if (WEAK.has(type)) return 'BACTERIA_HAPPY';
    return 'OBSTACLE_DODGE';
}

function runtimeDifficulty(difficulty: SegmentDifficulty): PatternDifficulty | null {
    switch (difficulty) {
        case SegmentDifficulty.EASY: return PatternDifficulty.EASY;
        case SegmentDifficulty.MEDIUM: return PatternDifficulty.MEDIUM;
        case SegmentDifficulty.HARD: return PatternDifficulty.HARD;
        default: return null; // EXTREME is not selectable by the live difficulty director.
    }
}

/** Returns null for segments that cannot be played safely or have invalid geometry. */
export function levelSegmentToPatternDef(segment: LevelSegment): PatternDef | null {
    const difficulty = runtimeDifficulty(segment.difficulty);
    if (difficulty === null) return null;
    if (!Number.isFinite(segment.length) || segment.length <= 0) return null;
    if (!segmentHasSafeRoute(segment)) return null;
    if (segment.elements.some(el => !Number.isFinite(el.z) || !Number.isFinite(el.lane) || el.z < 0 || el.z >= segment.length)) return null;

    const items: PatternItem[] = segment.elements.map(el => ({
        type: runtimeTypeFor(el),
        lane: Math.round(el.lane),
        zOffset: el.z,
        ...(el.yLevel === VerticalLevel.HI ? { yOffset: PATTERN_ITEM_Y_OFFSETS.HIGH } : {}),
        ...(el.yLevel === VerticalLevel.LOW ? { yOffset: PATTERN_ITEM_Y_OFFSETS.LOW } : {}),
    }));
    if (items.length === 0) return null;

    return { id: `segment:${segment.id}`, difficulty, length: segment.length, items };
}

export function buildSegmentChunks(segments: readonly LevelSegment[] = LEVEL_PATTERNS): PatternDef[] {
    const out: PatternDef[] = [];
    for (const segment of segments) {
        const def = levelSegmentToPatternDef(segment);
        if (def) out.push(def);
    }
    return out;
}

export const SEGMENT_CHUNKS: readonly PatternDef[] = buildSegmentChunks();

/** The pool the live generator draws whole road chunks from. */
export const LIVE_ROAD_CHUNKS: readonly PatternDef[] = [...ROAD_CHUNKS, ...SEGMENT_CHUNKS];
