import { describe, expect, it } from 'vitest';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { BiomeType } from '../../../types';

describe('100 km procedural generation stress', () => {
    it('continues producing bounded chunks across floating-origin rebases', () => {
        const generator = new ProceduralSystem('endless-100km-seed');
        let generated = 0;
        let localDistance = 0;
        let originOffset = 0;
        let nextChunk = 0;
        let previousLocalDistance = 0;

        for (let absoluteDistance = 0; absoluteDistance < 100000; absoluteDistance += 20) {
            localDistance = absoluteDistance - originOffset;
            if (localDistance > nextChunk - 110) {
                let chunk = new Float32Array();
                generator.setCallback(data => { chunk = data; });
                generator.requestChunk(-nextChunk, 8, 3, BiomeType.FALLOPIAN_TUBE);
                expect(chunk.length % 7).toBe(0);
                expect(chunk.length / 7).toBeLessThanOrEqual(400);
                generated += chunk.length / 7;
                nextChunk += 160;
            }
            if (localDistance >= 5000) {
                originOffset += 5000;
                nextChunk = Math.max(0, nextChunk - 5000);
                generator.shiftOrigin(5000);
            }
            expect(localDistance).toBeGreaterThanOrEqual(previousLocalDistance - 5000);
            previousLocalDistance = localDistance;
        }

        expect(generated).toBeGreaterThan(1000);
        expect(absoluteDistanceSafe(generated)).toBe(true);
    });
});

function absoluteDistanceSafe(generatedObjects: number): boolean {
    return Number.isSafeInteger(generatedObjects) && generatedObjects > 0;
}
