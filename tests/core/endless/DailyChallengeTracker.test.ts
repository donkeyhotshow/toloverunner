import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DailyChallengeTracker } from '../../../core/endless/DailyChallengeTracker';
import { getDailyChallenges } from '../../../core/endless/EndlessMetaObjectives';

/** The daily set is a date-seeded pick of 3 templates, so pin the clock to a day that has the metrics under test. */
function pinDayWithMetrics(...metrics: string[]): string {
    for (let offset = 0; offset < 366; offset++) {
        const day = new Date(Date.UTC(2026, 0, 1 + offset)).toISOString().slice(0, 10);
        const present = getDailyChallenges(day).map(item => item.metric);
        if (metrics.every(metric => present.includes(metric as typeof present[number]))) {
            vi.useFakeTimers({ toFake: ['Date'] });
            vi.setSystemTime(new Date(`${day}T12:00:00Z`));
            return day;
        }
    }
    throw new Error(`No day in 2026 contains metrics: ${metrics.join(', ')}`);
}

describe('DailyChallengeTracker', () => {
    beforeEach(() => localStorage.clear());
    afterEach(() => vi.useRealTimers());

    it('returns a stable daily set and tracks additive progress', () => {
        pinDayWithMetrics('genes');
        const tracker = new DailyChallengeTracker();
        const challenge = getDailyChallenges().find(item => item.metric === 'genes');
        expect(tracker.getSnapshot()).toHaveLength(3);
        expect(challenge).toBeDefined();
        if (!challenge) return;
        const reward = tracker.record('genes', challenge.target);
        expect(reward).toBe(challenge.rewardGenes);
        expect(tracker.record('genes', 1)).toBe(0);
        expect(tracker.getSnapshot().find(item => item.id === challenge.id)?.completed).toBe(true);
    });

    it('keeps precise distance internally but exposes whole metres to the UI', () => {
        pinDayWithMetrics('distance');
        const tracker = new DailyChallengeTracker();
        tracker.record('distance', 12.75);

        const distanceChallenge = tracker.getSnapshot().find(item => item.metric === 'distance');
        expect(distanceChallenge).toBeDefined();
        expect(distanceChallenge?.progress).toBe(12);
    });
});
