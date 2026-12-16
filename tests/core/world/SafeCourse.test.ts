import { describe, expect, test } from 'vitest';
import { entersSafeLane, safeLanes } from '../../../components/System/SafeCourse';
import { INTRO_END } from '../../../components/System/IntroCourse';
import { MIN_WAVE_GAP, ProceduralSystem } from '../../../components/System/Procedural';
import { BiomeType } from '../../../types';

const HAZARD_TYPES = new Set([0, 3, 8, 9, 10, 11]);

describe('single-player course', () => {
    test('each sector transition leaves both adjacent safe lanes clear', () => {
        for (let seed = 0; seed < 4; seed++) {
            for (let at = 120; at < 3000; at += 120) {
                const before = safeLanes(at - 1, 1, seed)[0]!;
                const after = safeLanes(at + 33, 1, seed)[0]!;
                expect(Math.abs(after - before)).toBe(1);
                expect(safeLanes(at + 1, 1, seed)).toEqual([before, after]);
                expect(entersSafeLane(before, 1, at + 1, 1, seed)).toBe(true);
                expect(entersSafeLane(after, 1, at + 31, 1, seed)).toBe(true);
            }
        }
    });

    test('generated batches keep their boundaries and a continuous clear route', () => {
        for (const seed of ['river', 'shell', 'spark', 'reef', 'green']) {
            const proc = new ProceduralSystem(seed);
            let segment = new Float32Array(0);
            proc.setCallback(data => { segment = new Float32Array(data); });
            let hazards = 0;
            let lastWave = -Infinity;
            let route = [0, 1, 2, 3];
            const actionWaves = new Map<number, { lanes: Set<number>; types: Set<number> }>();
            for (let start = 0; start < 3200; start += 160) {
                proc.requestChunk(-start, 8, 3, BiomeType.FALLOPIAN_TUBE);
                expect(segment.length).toBeGreaterThan(0);
                for (let i = 0; i < segment.length; i += 7) {
                    const z = -segment[i + 3]!;
                    expect(z).toBeGreaterThanOrEqual(start);
                    expect(z).toBeLessThan(start + 160);
                    if (!HAZARD_TYPES.has(segment[i]!)) continue;
                    expect([8, 9, 10, 11]).toContain(segment[i]);
                    hazards++;
                    if (segment[i] === 8 || segment[i] === 9) {
                        const wave = actionWaves.get(z) ?? { lanes: new Set<number>(), types: new Set<number>() };
                        wave.lanes.add(segment[i + 1]! / 2);
                        wave.types.add(segment[i]!);
                        actionWaves.set(z, wave);
                    }
                    if (z >= INTRO_END) {
                        expect(z === lastWave || z - lastWave >= MIN_WAVE_GAP).toBe(true);
                        lastWave = z;
                    }
                    expect(z).toBeGreaterThanOrEqual(24);
                    route = route.filter(offset => !entersSafeLane(segment[i + 1]! / 2, segment[i + 6]!, z, 1, offset));
                }
            }
            const actionPassableWaves = [...actionWaves.entries()]
                .filter(([, wave]) => wave.lanes.size === 3 && wave.types.size === 1);
            expect(route.length > 0 || actionPassableWaves.length > 0).toBe(true);
            for (const [, wave] of actionPassableWaves) expect([8, 9]).toContain([...wave.types][0]);
            expect(hazards).toBeGreaterThan(15);
        }
    });
});
