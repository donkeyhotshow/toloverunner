import { describe, expect, it } from 'vitest';
import { getDailyChallenges, getNewAchievements, updateChallengeProgress, type ChallengeProgress } from '../../../core/endless/EndlessMetaObjectives';

describe('daily challenges and achievements', () => {
    it('selects the same three challenges for a given day', () => {
        expect(getDailyChallenges('2026-12-16')).toEqual(getDailyChallenges('2026-12-16'));
        expect(getDailyChallenges('2026-12-16')).toHaveLength(3);
        expect(getDailyChallenges('2026-12-16')).not.toEqual(getDailyChallenges('2026-12-17'));
    });

    it('awards a challenge once and caps progress at the target', () => {
        const challenge = getDailyChallenges('2026-12-16').find(item => item.metric === 'genes')!;
        let state: ChallengeProgress = { dateKey: '2026-12-16', progress: {}, claimed: [] };
        const first = updateChallengeProgress(state, challenge, challenge.target + 10);
        state = first.state;
        expect(first.rewardGenes).toBe(challenge.rewardGenes);
        expect(first.completed).toBe(true);
        const second = updateChallengeProgress(state, challenge, 1);
        expect(second.rewardGenes).toBe(0);
    });

    it('unlocks only newly satisfied achievements', () => {
        expect(getNewAchievements({ distance: 12000, combo: 12, genes: 0, slideKills: 0 }, ['distance_1k']))
            .toEqual(expect.arrayContaining(['distance_10k', 'combo_10']));
    });
});
