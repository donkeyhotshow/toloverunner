import { eventBus } from '../../utils/eventBus';
import { ACHIEVEMENTS, getNewAchievements } from './EndlessMetaObjectives';

type AchievementMetric = 'distance' | 'combo' | 'genes' | 'slideKills';
type AchievementStats = Record<AchievementMetric, number>;
const STORAGE_KEY = 'tlr_achievements_v1';
const EMPTY_STATS: AchievementStats = { distance: 0, combo: 0, genes: 0, slideKills: 0 };

export class AchievementTracker {
    private stats: AchievementStats = { ...EMPTY_STATS };
    private unlocked: string[] = [];

    constructor() {
        try {
            const saved = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 'null') as {
                stats?: Partial<AchievementStats>; unlocked?: string[];
            } | null;
            if (saved) {
                this.stats = { ...EMPTY_STATS, ...(saved.stats ?? {}) };
                this.unlocked = Array.isArray(saved.unlocked) ? saved.unlocked.filter(id => ACHIEVEMENTS.some(item => item.id === id)) : [];
            }
        } catch {
            this.stats = { ...EMPTY_STATS };
            this.unlocked = [];
        }
    }

    record(metric: AchievementMetric, amount: number): { unlocked: string[]; rewardGenes: number } {
        const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
        if (safeAmount <= 0) return { unlocked: [], rewardGenes: 0 };
        const previousValue = this.stats[metric];
        this.stats[metric] = metric === 'combo'
            ? Math.max(previousValue, safeAmount)
            : previousValue + safeAmount;
        const newlyUnlocked = getNewAchievements(this.stats, this.unlocked);
        if (newlyUnlocked.length > 0) this.unlocked.push(...newlyUnlocked);
        const shouldPersist = metric !== 'distance'
            || Math.floor(this.stats.distance / 100) > Math.floor(previousValue / 100)
            || newlyUnlocked.length > 0;
        if (shouldPersist) {
            try {
                globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify({ stats: this.stats, unlocked: this.unlocked }));
            } catch {
                // Achievement persistence is best-effort.
            }
        }
        if (newlyUnlocked.length > 0) eventBus.emit('achievement:unlocked', { ids: newlyUnlocked });
        return { unlocked: newlyUnlocked, rewardGenes: newlyUnlocked.length * 10 };
    }

    getSnapshot() {
        return ACHIEVEMENTS.map(item => ({ ...item, unlocked: this.unlocked.includes(item.id) }));
    }
}

export const achievementTracker = new AchievementTracker();
