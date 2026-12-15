import { expect, it } from 'vitest';
import { INTRO_END, INTRO_LESSONS, introLessonAt } from '../../../components/System/IntroCourse';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { safeLanes } from '../../../components/System/SafeCourse';
import { TYPE_MAP_KEYS } from '../../../components/System/PatternDefinitions';
import { BiomeType } from '../../../types';

it('teaches each hazard one at a time and always leaves the reserved lane open', () => {
    for (const seed of ['test', 'forest', 'bacteria', 'north', 'blue', 'shell', 'milk', 'wind']) {
        const world = new ProceduralSystem(seed);
        const objects: number[][] = [];
        world.setCallback(buffer => {
            for (let i = 0; i < buffer.length; i += 7) objects.push([...buffer.slice(i, i + 7)]);
        });
        world.requestChunk(0, 8, 3, BiomeType.FALLOPIAN_TUBE);
        world.requestChunk(-160, 8, 3, BiomeType.FALLOPIAN_TUBE);
        world.requestChunk(-320, 8, 3, BiomeType.FALLOPIAN_TUBE);
        for (const lesson of INTRO_LESSONS) {
            expect(introLessonAt(lesson.at - 5)?.kind).toBe(lesson.kind);
            expect(introLessonAt(lesson.at + 3)?.kind).not.toBe(lesson.kind);
            const hazard = objects.filter(row => row[0] === TYPE_MAP_KEYS[lesson.type] && row[3] === -lesson.at);
            expect(hazard).toHaveLength(1);
            expect(hazard[0]?.[1]).toBe(world.introLessonLane(lesson.at, lesson.lane) * 2);
        }
        const offset = (world as unknown as { routeOffset: number }).routeOffset;
        for (const row of objects) {
            const at = -(row[3] ?? 0);
            if (row[0] === TYPE_MAP_KEYS.COIN && at >= 82 && at < INTRO_END && !INTRO_LESSONS.some(l => l.kind !== 'knockout' && Math.abs(l.at - at) <= 4)) {
                expect(safeLanes(at, 1, offset)).toContain((row[1] ?? 0) / 2);
            }
        }
        for (let d = 0; d < INTRO_END; d++) {
            expect(INTRO_LESSONS.filter(l => d >= l.at - l.lead && d <= l.at + 2).length).toBeLessThanOrEqual(1);
        }
    }
});

it('provides a vertical coin arc over spikes and a low route beneath the ciliate', () => {
    const world = new ProceduralSystem('lesson-arcs');
    const rows: number[][] = [];
    world.setCallback(buffer => {
        for (let i = 0; i < buffer.length; i += 7) rows.push([...buffer.slice(i, i + 7)]);
    });
    world.requestChunk(0, 8, 3, BiomeType.FALLOPIAN_TUBE);
    world.requestChunk(-160, 8, 3, BiomeType.FALLOPIAN_TUBE);
    for (const lesson of INTRO_LESSONS) {
        if (lesson.kind === 'knockout') continue;
        const lane = world.introLessonLane(lesson.at, lesson.lane) * 2;
        const guide = rows.filter(r => r[0] === TYPE_MAP_KEYS.COIN && r[1] === lane && Math.abs((r[3] ?? 0) + lesson.at) <= 4);
        expect(guide).toHaveLength(3);
        expect(guide[1]?.[2]).toBeCloseTo(lesson.kind === 'jump' ? 2 : .38);
    }
});
