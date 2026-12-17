import { describe, expect, it } from 'vitest';
import { getDecorDepthFade } from '../../../core/visual/decorDepthFade';

describe('ambient decoration depth fade', () => {
    it('keeps nearby and behind-camera decoration fully visible', () => {
        expect(getDecorDepthFade(0, 160)).toBe(1);
        expect(getDecorDepthFade(12, 160)).toBe(1);
    });

    it('fades objects in smoothly across the far draw-range boundary', () => {
        expect(getDecorDepthFade(-160, 160)).toBe(0);
        expect(getDecorDepthFade(-145, 160)).toBeGreaterThan(0);
        expect(getDecorDepthFade(-145, 160)).toBeLessThan(1);
        expect(getDecorDepthFade(-130, 160)).toBe(1);
    });

    it('handles invalid inputs without producing NaN', () => {
        expect(getDecorDepthFade(Number.NaN, 160)).toBe(0);
        expect(getDecorDepthFade(-10, 0)).toBe(0);
        expect(getDecorDepthFade(-10, 160, 0)).toBe(1);
    });
});
