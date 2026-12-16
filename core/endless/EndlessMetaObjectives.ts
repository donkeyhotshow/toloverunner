export type ChallengeMetric = 'distance' | 'genes' | 'slideKills' | 'combo';
export interface DailyChallenge {
    id: string;
    metric: ChallengeMetric;
    target: number;
    rewardGenes: number;
    title: string;
}

const CHALLENGE_TEMPLATES: readonly Omit<DailyChallenge, 'id'>[] = [
    { metric: 'distance', target: 1200, rewardGenes: 12, title: 'Подолай 1 200 метрів' },
    { metric: 'distance', target: 2500, rewardGenes: 22, title: 'Подолай 2 500 метрів' },
    { metric: 'genes', target: 8, rewardGenes: 14, title: 'Збери 8 Генів' },
    { metric: 'genes', target: 18, rewardGenes: 26, title: 'Збери 18 Генів' },
    { metric: 'slideKills', target: 5, rewardGenes: 16, title: 'Збий 5 ворогів підкатом' },
    { metric: 'slideKills', target: 12, rewardGenes: 28, title: 'Збий 12 ворогів підкатом' },
    { metric: 'combo', target: 15, rewardGenes: 18, title: 'Досягни комбо 15' },
    { metric: 'combo', target: 30, rewardGenes: 32, title: 'Досягни комбо 30' },
];

function hashText(value: string): number {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) hash = Math.imul(hash ^ value.charCodeAt(i), 16777619);
    return hash >>> 0;
}

export function getDailyChallenges(dateKey = new Date().toISOString().slice(0, 10)): DailyChallenge[] {
    const ranked = CHALLENGE_TEMPLATES.map((challenge, index) => ({
        challenge,
        rank: hashText(dateKey + ':' + challenge.metric + ':' + index),
    })).sort((a, b) => a.rank - b.rank);
    return ranked.slice(0, 3).map(({ challenge }, index) => ({
        ...challenge,
        id: dateKey + ':' + index + ':' + challenge.metric,
    }));
}

export interface ChallengeProgress {
    dateKey: string;
    progress: Record<string, number>;
    claimed: string[];
}

export function updateChallengeProgress(
    state: ChallengeProgress,
    challenge: DailyChallenge,
    amount: number,
): { state: ChallengeProgress; rewardGenes: number; completed: boolean } {
    const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
    if (state.dateKey !== challenge.id.slice(0, 10) || state.claimed.includes(challenge.id)) {
        return { state, rewardGenes: 0, completed: state.claimed.includes(challenge.id) };
    }
    const nextValue = Math.min(challenge.target, (state.progress[challenge.id] ?? 0) + safeAmount);
    const progress = { ...state.progress, [challenge.id]: nextValue };
    const completed = nextValue >= challenge.target;
    const claimed = completed ? [...state.claimed, challenge.id] : state.claimed;
    return {
        state: { ...state, progress, claimed },
        rewardGenes: completed ? challenge.rewardGenes : 0,
        completed,
    };
}

export const ACHIEVEMENTS = [
    { id: 'distance_1k', title: 'Перший кілометр', metric: 'distance', target: 1000 },
    { id: 'distance_10k', title: 'Десять кілометрів', metric: 'distance', target: 10000 },
    { id: 'distance_50k', title: 'Марафонець', metric: 'distance', target: 50000 },
    { id: 'combo_10', title: 'Комбо x10', metric: 'combo', target: 10 },
    { id: 'combo_50', title: 'Комбо x50', metric: 'combo', target: 50 },
    { id: 'genes_100', title: 'Колекціонер', metric: 'genes', target: 100 },
    { id: 'slide_kills_25', title: 'Підкат майстра', metric: 'slideKills', target: 25 },
] as const;

export function getNewAchievements(
    stats: { distance: number; combo: number; genes: number; slideKills: number },
    unlocked: readonly string[],
): string[] {
    return ACHIEVEMENTS
        .filter(item => !unlocked.includes(item.id) && stats[item.metric] >= item.target)
        .map(item => item.id);
}
