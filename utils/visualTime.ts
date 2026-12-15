/** A tab resume or missed frame must never advance an entire animated beat at once. */
export function visualDelta(raw: number, cap = 1 / 15): number {
    return Number.isFinite(raw) && raw > 0 ? Math.min(raw, cap) : 0;
}

export function easeInOut(value: number): number {
    const t = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
    return t * t * (3 - 2 * t);
}

export function blend(start: number, end: number, amount: number): number {
    return start + (end - start) * amount;
}
