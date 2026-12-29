import { describe, expect, it } from 'vitest';
import { CurveHelper } from '../../../core/utils/CurveHelper';

describe('CurveHelper', () => {
    it('returns a stable shape with finite curve values', () => {
        const sample = CurveHelper.getCurveAt(12.5);

        expect(sample).toEqual({
            x: expect.any(Number),
            y: 0,
            rotY: expect.any(Number)
        });
        expect(Number.isFinite(sample.x)).toBe(true);
        expect(Number.isFinite(sample.rotY)).toBe(true);
    });

    it('reuses its fixed-size result pool instead of allocating per call', () => {
        const first = CurveHelper.getCurveAt(0);

        for (let i = 0; i < 199; i += 1) {
            CurveHelper.getCurveAt(i * 3);
        }

        expect(CurveHelper.getCurveAt(600)).toBe(first);
    });

    it('keeps straight-track offsets at zero', () => {
        const sample = CurveHelper.getCurveAt(123.45);

        expect(sample.x).toBe(0);
        expect(sample.y).toBe(0);
        expect(sample.rotY).toBe(0);
    });
});
