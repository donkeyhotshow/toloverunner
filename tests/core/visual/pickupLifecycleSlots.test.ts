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
    
    it('preserves object-owned animation slots through repeated packed-list compaction', () => {
        const slots = mk(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
        let activeIds = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        for (let step = 0; step < 240; step++) {
            const removeAt = step % activeIds.length;
            activeIds.splice(removeAt, 1);
            for (let index = 0; index < activeIds.length; index++) {
                const id = activeIds[index]!;
                if (!alignLifecycleSlot(slots, index, id)) {
                    slots[index]!.id = id;
                    slots[index]!.tag = `state-${id}`;
                }
            }
            for (let index = activeIds.length; index < slots.length; index++) {
                slots[index]!.id = '';
                slots[index]!.tag = '';
            }
            const nextId = `pickup-${step}`;
            activeIds.push(nextId);
            const nextIndex = activeIds.length - 1;
            slots[nextIndex]!.id = nextId;
            slots[nextIndex]!.tag = `state-${nextId}`;
            for (let index = 0; index < activeIds.length; index++) {
                expect(slots[index]!.id).toBe(activeIds[index]);
                expect(slots[index]!.tag).toBe(`state-${activeIds[index]}`);
            }
        }
    });
});
