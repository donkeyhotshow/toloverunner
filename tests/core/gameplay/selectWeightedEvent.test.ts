import { describe, expect, it } from 'vitest';
import { selectWeightedEvent } from '../../../core/gameplay/selectWeightedEvent';

describe('dynamic event weighted selection', () => {
    it('keeps every event reachable when conditional weights exceed one', () => {
        const weights = {
            speed_boost: 0.3,
            coin_rain: 0.25,
            obstacle_wave: 0.2,
            perfect_zone: 0.4,
            combo_multiplier: 0.3,
        } as const;

        expect(selectWeightedEvent(weights, 0.05)).toBe('speed_boost');
        expect(selectWeightedEvent(weights, 0.95)).toBe('combo_multiplier');
    });

    it('preserves the no-event probability when total weights are below one', () => {
        const weights = { speed_boost: 0.1, coin_rain: 0.15 } as const;
        expect(selectWeightedEvent(weights, 0.1)).toBe('coin_rain');
        expect(selectWeightedEvent(weights, 0.9)).toBeNull();
    });

    it('ignores invalid and non-positive weights and rejects invalid rolls', () => {
        const weights = {
            invalid: Number.NaN,
            negative: -1,
            zero: 0,
            valid: 0.5,
        } as const;
        expect(selectWeightedEvent(weights, 0.75)).toBeNull();
        expect(selectWeightedEvent(weights, Number.NaN)).toBeNull();
    });
});
