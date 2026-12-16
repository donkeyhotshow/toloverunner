/**
 * Selects a weighted event without making later entries unreachable when
 * conditional weights sum above one. If weights sum below one, the remaining
 * probability intentionally represents a no-event roll.
 */
export function selectWeightedEvent<T extends string>(
    weights: Readonly<Record<T, number>>,
    roll: number
): T | null {
    if (!Number.isFinite(roll)) return null;

    const eventTypes = Object.keys(weights) as T[];
    let total = 0;
    for (const eventType of eventTypes) {
        const weight = weights[eventType];
        if (Number.isFinite(weight) && weight > 0) total += weight;
    }
    if (total <= 0) return null;

    const normalizedRoll = Math.min(1 - Number.EPSILON, Math.max(0, roll));
    const threshold = normalizedRoll * Math.max(1, total);
    let cumulative = 0;

    for (const eventType of eventTypes) {
        const weight = weights[eventType];
        if (!Number.isFinite(weight) || weight <= 0) continue;
        cumulative += weight;
        if (threshold < cumulative) return eventType;
    }

    return null;
}
