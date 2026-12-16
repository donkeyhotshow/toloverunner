import { describe, expect, it } from 'vitest';
import { ProceduralSystem } from '../../../components/System/Procedural';
import { BiomeType } from '../../../types';

function generate(seed: string, startZ: number, offset = 0): Float32Array {
    const generator = new ProceduralSystem(seed);
    if (offset > 0) generator.shiftOrigin(offset);
    let result = new Float32Array();
    generator.setCallback(data => { result = new Float32Array(data); });
    generator.requestChunk(startZ, 8, 3, BiomeType.FALLOPIAN_TUBE);
    return result;
}

describe('endless procedural origin rebasing', () => {
    it('preserves the generated pattern stream when local coordinates are rebased', () => {
        const before = generate('same-seed', -5000);
        const after = generate('same-seed', 0, 5000);
        expect(after.length).toBe(before.length);
        for (let i = 0; i < before.length; i += 7) {
            expect(after[i]).toBe(before[i]);
            expect(after[i + 1]).toBe(before[i + 1]);
            expect(after[i + 2]).toBe(before[i + 2]);
            expect(after[i + 3]! - 5000).toBeCloseTo(before[i + 3]!, 4);
        }
    });
});
