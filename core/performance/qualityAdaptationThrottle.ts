/** Returns whether the quality controller's independent sampling interval elapsed. */
export const shouldRunQualityAdaptation = (
    now: number,
    lastAdaptationAt: number,
    intervalMs = 500
): boolean => {
    if (!Number.isFinite(now) || !Number.isFinite(lastAdaptationAt) || !Number.isFinite(intervalMs) || intervalMs <= 0) {
        return false;
    }
    return now - lastAdaptationAt >= intervalMs;
};
