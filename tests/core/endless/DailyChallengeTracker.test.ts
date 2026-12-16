import { describe, expect, it, beforeEach } from 'vitest';
import { DailyChallengeTracker } from '../../../core/endless/DailyChallengeTracker';
import { getDailyChallenges } from '../../../core/endless/EndlessMetaObjectives';

describe('DailyChallengeTracker', () => {
    beforeEach(() => localStorage.clear());

    it('returns a stable daily set and tracks additive progress', () => {
        const tracker = new DailyChallengeTracker();
        const challenge = getDailyChallenges().find(item => item.metric === 'genes');
        expect(tracker.getSnapshot()).toHaveLength(3);
        if (!challenge) return;
        const reward = tracker.record('genes', challenge.target);
        expect(reward).toBe(challenge.rewardGenes);
        expect(tracker.record('genes', 1)).toBe(0);
        expect(tracker.getSnapshot().find(item => item.id === challenge.id)?.completed).toBe(true);
    });
});
