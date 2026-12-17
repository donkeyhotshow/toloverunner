import { describe, expect, it } from 'vitest';
import { BioEventDirector } from '../../../core/events/BioEventDirector';

describe('BioEventDirector', () => {
    it('does not schedule an event during the opening tutorial distance', () => {
        const director = new BioEventDirector('tutorial-seed');
        expect(director.update(319)).toBeNull();
    });

    it('produces the same event sequence for the same seed', () => {
        const first = new BioEventDirector('repeatable-run');
        const second = new BioEventDirector('repeatable-run');
        const firstEvents = [first.update(1000), first.update(1500), first.update(2000)];
        const secondEvents = [second.update(1000), second.update(1500), second.update(2000)];
        expect(firstEvents).toEqual(secondEvents);
    });

    it('spaces events and emits at most one event after a large distance jump', () => {
        const director = new BioEventDirector('large-jump');
        const first = director.update(1200);
        expect(first).not.toBeNull();
        expect(director.update(1200)).toBeNull();
        const second = director.update(3000);
        expect(second).not.toBeNull();
        expect(second?.id).not.toBe(first?.id);
    });

    it('ignores invalid and backwards distance values', () => {
        const director = new BioEventDirector('distance-guard');
        expect(director.update(Number.NaN)).toBeNull();
        expect(director.update(-1)).toBeNull();
        director.update(1000);
        expect(director.update(999)).toBeNull();
    });

    it('resets sequence and schedule when a new run starts', () => {
        const director = new BioEventDirector('reset-seed');
        const beforeReset = director.update(1000);
        director.reset('reset-seed');
        expect(director.update(1000)).toEqual(beforeReset);
    });
});
