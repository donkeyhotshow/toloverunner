import { describe, expect, it } from 'vitest';
import { alignLifecycleSlot } from '../../../core/visual/pickupLifecycleSlots';

const mk = (ids: string[]) => ids.map(id => ({ id, tag: `state-${id}` }));

describe('alignLifecycleSlot', () => {
    it('keeps animation state with its pickup when an earlier pickup is released', () => {
        const slots = mk(['a', 'b', 'c', '']);
        const before = { b: slots[1], c: slots[2] };
        // `a` released: packed list is now [b, c]
        expect(alignLifecycleSlot(slots, 0, 'b')).toBe(true);
        expect(slots[0]).toBe(before.b);
        expect(alignLifecycleSlot(slots, 1, 'c')).toBe(true);
        expect(slots[1]).toBe(before.c);
    });
    it('is a no-op when the slot already matches', () => {
        const slots = mk(['a', 'b']);
        const first = slots[0];
        expect(alignLifecycleSlot(slots, 0, 'a')).toBe(true);
        expect(slots[0]).toBe(first);
    });
    it('returns false for a new pickup without moving anything', () => {
        const slots = mk(['a', 'b']);
        const snapshot = [...slots];
        expect(alignLifecycleSlot(slots, 1, 'new')).toBe(false);
        expect(slots).toEqual(snapshot);
    });
});
