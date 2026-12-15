import { describe, expect, it } from 'vitest';
import { formTissueProp, sceneryDepth, SCENERY_PERIOD } from '../../../components/World/intestinalScenery';
import { hazardBreath, VIRUS_STYLES, type VirusStyle } from '../../../components/World/organicCourse';

describe('intestinal art stays separate from gameplay', () => {
    it('wraps occluded scenery off screen and tracks the course one to one', () => {
        expect(sceneryDepth(0, 40)).toBe(-40);
        expect(sceneryDepth(4, 40)).toBe(-36);
        expect(sceneryDepth(53, 40)).toBe(13);
        expect(sceneryDepth(53.01, 40)).toBeCloseTo(13 - SCENERY_PERIOD + .01);
        expect(sceneryDepth(SCENERY_PERIOD * 36 + 4, 40)).toBe(-36);
    });

    it('batches each decorative species into one vertex-colored model', () => {
        for (const kind of ['villi', 'cells', 'watcher'] as const) {
            const geo = formTissueProp(kind);
            const positions = geo.getAttribute('position');
            expect(geo.getAttribute('color').count).toBe(positions.count);
            expect(geo.boundingSphere!.radius).toBeGreaterThan(.4);
            expect(positions.count).toBeLessThan(7000);
            geo.dispose();
        }
    });

    it('keeps hazard animation bounded and turns breathing off for reduced motion', () => {
        const kinds = Object.keys(VIRUS_STYLES) as VirusStyle[];
        for (const kind of kinds) {
            const poses = Array.from({ length: 60 }, (_, i) => hazardBreath(kind, i / 7, 2, false));
            expect(Math.min(...poses)).toBeGreaterThanOrEqual(.86 - 1e-7);
            expect(Math.max(...poses)).toBeLessThanOrEqual(1);
            expect(hazardBreath(kind, 5, 2, true)).toBe(1);
        }
        expect(hazardBreath('weak', 2, .7, false)).not.toBe(hazardBreath('dodge', 2, .7, false));
    });
});
