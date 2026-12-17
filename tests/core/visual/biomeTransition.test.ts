import { describe, expect, it } from 'vitest';
import { BIOME_TRANSITION_SECONDS, smoothstepTransition } from '../../../core/visual/biomeTransition';

describe('biome transition timing', () => {
    it('uses a deliberate multi-second blend window', () => {
        expect(BIOME_TRANSITION_SECONDS).toBe(4.2);
    });

    it('smooths both ends of the transition without overshooting', () => {
        expect(smoothstepTransition(-1)).toBe(0);
        expect(smoothstepTransition(0)).toBe(0);
        expect(smoothstepTransition(0.5)).toBe(0.5);
        expect(smoothstepTransition(1)).toBe(1);
        expect(smoothstepTransition(2)).toBe(1);
        expect(smoothstepTransition(Number.NaN)).toBe(0);
    });
});
