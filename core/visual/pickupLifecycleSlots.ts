/**
 * Keeps per-pickup animation slots attached to the pickup id when the packed pickup
 * list shifts after a release. Swaps (no allocation) the slot holding `id` into `index`.
 * Returns true when a slot already holds `id` at `index` afterwards.
 */
export function alignLifecycleSlot<T extends { id: string }>(slots: T[], index: number, id: string): boolean {
    if (slots[index]!.id === id) return true;
    for (let j = index + 1; j < slots.length; j++) {
        if (slots[j]!.id === id) {
            const moved = slots[j]!;
            slots[j] = slots[index]!;
            slots[index] = moved;
            return true;
        }
    }
    return false;
}
