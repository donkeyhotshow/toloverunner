import { beforeEach, describe, expect, it } from 'vitest';
import { AchievementTracker } from '../../../core/endless/AchievementTracker';

describe('AchievementTracker', () => {
    beforeEach(() => localStorage.clear());

    it('unlocks once and grants the reward once', () => {
        const tracker = new AchievementTracker();
        const first = tracker.record('distance', 1200);
        expect(first.unlocked).toContain('distance_1k');
        expect(first.rewardGenes).toBe(10);
        expect(tracker.record('distance', 100)).toEqual({ unlocked: [], rewardGenes: 0 });
        expect(tracker.getSnapshot().find(item => item.id === 'distance_1k')?.unlocked).toBe(true);
    });

    it('tracks combo as a maximum rather than a sum', () => {
        const tracker = new AchievementTracker();
        const first = tracker.record('combo', 10);
        const second = tracker.record('combo', 8);
        expect(first.unlocked).toContain('combo_10');
        expect(second.unlocked).toEqual([]);
    });
});
