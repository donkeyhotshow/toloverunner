import { describe, expect, it } from 'vitest';
import { ExtendedObstacleType } from '../../../core/level-generation/LevelObjectTypes';
import { LEVEL_PATTERNS, PatternDifficulty as SegDifficulty, VerticalLevel, type LevelSegment } from '../../../core/level-generation/LevelPatternLibrary';
import { getPatternItemBaseY, ProceduralSystem } from '../../../components/System/Procedural';
import { PATTERN_ITEM_Y_OFFSETS, ROAD_CHUNKS, TYPE_MAP_KEYS } from '../../../components/System/PatternDefinitions';
import { LIVE_ROAD_CHUNKS, SEGMENT_CHUNKS, levelSegmentToPatternDef, runtimeTypeFor } from '../../../components/System/LevelSegmentChunks';
import { BiomeType } from '../../../types';

const HAZARDS = new Set(['OBSTACLE_JUMP', 'OBSTACLE_SLIDE', 'OBSTACLE_DODGE', 'BACTERIA_HAPPY', 'GLOBUS_VULGARIS', 'GLOBUS_IRRITATUS', 'VERMIS_ELECTRICUS', 'VERMIS_OSCILLANS']);
const ESCAPABLE = new Set(['OBSTACLE_JUMP', 'OBSTACLE_SLIDE', 'BACTERIA_HAPPY', 'GLOBUS_VULGARIS', 'GLOBUS_IRRITATUS', 'VERMIS_ELECTRICUS', 'VERMIS_OSCILLANS']);

describe('LevelSegment catalogue feeds the live generator', () => {
  it('converts a meaningful share of the catalogue with unique, namespaced ids', () => {
    expect(SEGMENT_CHUNKS.length).toBeGreaterThanOrEqual(10);
    const ids = LIVE_ROAD_CHUNKS.map(chunk => chunk.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SEGMENT_CHUNKS.every(chunk => chunk.id.startsWith('segment:'))).toBe(true);
    expect(LIVE_ROAD_CHUNKS.length).toBe(ROAD_CHUNKS.length + SEGMENT_CHUNKS.length);
  });

  it('only emits valid runtime types, lanes and offsets', () => {
    for (const chunk of SEGMENT_CHUNKS) {
      expect(chunk.length).toBeGreaterThan(0);
      for (const item of chunk.items) {
        expect(item.type in TYPE_MAP_KEYS, `${chunk.id}:${item.type}`).toBe(true);
        expect(Math.abs(item.lane)).toBeLessThanOrEqual(2);
        expect(item.zOffset).toBeGreaterThanOrEqual(0);
        expect(item.zOffset).toBeLessThan(chunk.length);
      }
    }
  });

  it('never leaves a collision window with every lane blocked and no escape', () => {
    for (const chunk of SEGMENT_CHUNKS) {
      const blockers = chunk.items.filter(item => HAZARDS.has(item.type));
      for (const anchor of blockers) {
        const window = blockers.filter(item => Math.abs(item.zOffset - anchor.zOffset) <= 2);
        const allBlocked = [-1, 0, 1].every(lane => window.some(item => item.lane === lane));
        if (!allBlocked) continue;
        const everyLaneEscapable = [-1, 0, 1].every(lane => window.filter(item => item.lane === lane).every(item => ESCAPABLE.has(item.type)));
        expect(everyLaneEscapable, `${chunk.id} @${anchor.zOffset}`).toBe(true);
      }
    }
  });

  it('maps heights and pickups faithfully and keeps escapes escapable', () => {
    expect(runtimeTypeFor({ type: ExtendedObstacleType.BACILLUS_MAGNUS, lane: 0, z: 1, yLevel: VerticalLevel.HI })).toBe('OBSTACLE_JUMP');
    expect(runtimeTypeFor({ type: ExtendedObstacleType.BACILLUS_MAGNUS, lane: 0, z: 1, yLevel: VerticalLevel.LOW })).toBe('OBSTACLE_SLIDE');
    expect(runtimeTypeFor({ type: 'coin', lane: 0, z: 1 })).toBe('COIN');
    expect(runtimeTypeFor({ type: 'crystal', lane: 0, z: 1 })).toBe('GENE');
    expect(runtimeTypeFor({ type: ExtendedObstacleType.GLOBUS_VULGARIS, lane: 0, z: 1 })).toBe('GLOBUS_VULGARIS');
    expect(runtimeTypeFor({ type: ExtendedObstacleType.VIRUS_CORONA, lane: 0, z: 1 })).toBe('OBSTACLE_DODGE');

    const verticalPickups = levelSegmentToPatternDef({
      id: 'vertical-pickups',
      difficulty: SegDifficulty.EASY,
      name: 'vertical pickups',
      idea: 'preserve authored pickup heights',
      length: 20,
      elements: [
        { type: 'coin', lane: 0, z: 5, yLevel: VerticalLevel.HI },
        { type: 'coin', lane: 1, z: 10, yLevel: VerticalLevel.LOW },
        { type: 'coin', lane: -1, z: 15 },
      ],
    });
    expect(verticalPickups?.items.map(item => item.yOffset)).toEqual([PATTERN_ITEM_Y_OFFSETS.HIGH, PATTERN_ITEM_Y_OFFSETS.LOW, undefined]);
    expect(getPatternItemBaseY('COIN', { yOffset: PATTERN_ITEM_Y_OFFSETS.HIGH }, false)).toBe(PATTERN_ITEM_Y_OFFSETS.HIGH);
    expect(getPatternItemBaseY('COIN', { yOffset: PATTERN_ITEM_Y_OFFSETS.LOW }, false)).toBe(PATTERN_ITEM_Y_OFFSETS.LOW);
    expect(getPatternItemBaseY('COIN', { yOffset: 0.2 }, false)).toBe(0.35);
    expect(getPatternItemBaseY('COIN', {}, false)).toBe(PATTERN_ITEM_Y_OFFSETS.COIN_DEFAULT);
    expect(getPatternItemBaseY('GENE', { yOffset: PATTERN_ITEM_Y_OFFSETS.HIGH }, false)).toBe(PATTERN_ITEM_Y_OFFSETS.HIGH);
    expect(getPatternItemBaseY('OBSTACLE_JUMP', { yOffset: 1.18 }, true)).toBe(0);
  });

  it('rejects unsafe, invalid and unselectable segments', () => {
    const base: LevelSegment = { id: 'T', difficulty: SegDifficulty.EASY, name: 't', idea: 't', length: 30, elements: [] };
    const wall = [-1, 0, 1].map(lane => ({ type: ExtendedObstacleType.VIRUS_CORONA, lane, z: 10 }));
    expect(levelSegmentToPatternDef({ ...base, elements: wall })).toBeNull();
    expect(levelSegmentToPatternDef({ ...base, elements: [{ type: 'coin', lane: 0, z: 99 }] })).toBeNull();
    expect(levelSegmentToPatternDef({ ...base, elements: [{ type: 'coin', lane: 0, z: Number.NaN }] })).toBeNull();
    expect(levelSegmentToPatternDef({ ...base, difficulty: SegDifficulty.EXTREME, elements: [{ type: 'coin', lane: 0, z: 3 }] })).toBeNull();
    expect(levelSegmentToPatternDef({ ...base, elements: [{ type: 'coin', lane: 0, z: 3 }] })?.id).toBe('segment:T');
  });

  it('is actually selectable by the live generator, and stays deterministic', () => {
    const picked = new Set<string>();
    for (const seed of ['seg-a', 'seg-b', 'seg-c', 'seg-d']) {
      const generator = new ProceduralSystem(seed) as unknown as { selectRoadChunk(distance: number, biome: BiomeType): { id: string } | null };
      for (let i = 0; i < 80; i++) {
        const chunk = generator.selectRoadChunk(200 + i * 60, BiomeType.FALLOPIAN_TUBE);
        if (chunk) picked.add(chunk.id);
      }
    }
    expect([...picked].some(id => id.startsWith('segment:'))).toBe(true);
    expect([...picked].some(id => !id.startsWith('segment:'))).toBe(true);

    const run = () => {
      const out: number[] = [];
      const generator = new ProceduralSystem('seg-determinism');
      generator.setCallback(buffer => out.push(...buffer));
      for (let chunk = 0; chunk < 6; chunk++) generator.requestChunk(-chunk * 160, 8, 3, BiomeType.FALLOPIAN_TUBE);
      return out;
    };
    expect(run()).toEqual(run());
  });

  it('keeps the whole catalogue accounted for', () => {
    const converted = LEVEL_PATTERNS.filter(segment => levelSegmentToPatternDef(segment)).length;
    expect(converted).toBe(SEGMENT_CHUNKS.length);
  });
});
