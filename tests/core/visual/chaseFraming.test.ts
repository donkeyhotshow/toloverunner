import { describe, expect, it } from 'vitest';
import { chaseFraming } from '../../../components/World/chaseFraming';

describe('runner chase framing', () => {
    it('matches the centered start and tracks both outside lanes', () => {
        expect(chaseFraming(0, 0, false, false)).toEqual({ cameraX: 0, cameraLift: 0, aimX: 0, aimLift: 0 });
        expect(chaseFraming(-2, 2, false, false)).toEqual({ cameraX: -1.1, cameraLift: .78, aimX: -1.4, aimLift: .64 });
        expect(chaseFraming(2, 0, true, false)).toEqual({ cameraX: 1.1, cameraLift: 0, aimX: 1.4, aimLift: -.1 });
    });

    it('bounds bad input and tones down optional movement', () => {
        expect(chaseFraming(99, Infinity, false, false).cameraLift).toBe(0);
        expect(chaseFraming(99, Infinity, false, false).aimX).toBeCloseTo(2.1);
        expect(chaseFraming(2, 2, false, true).cameraLift).toBeLessThan(chaseFraming(2, 2, false, false).cameraLift);
        expect(chaseFraming(0, 0, true, true).aimLift).toBe(0);
    });
});
