import { eventBus } from '../../utils/eventBus';
import { getDailyChallenges, type ChallengeMetric, type ChallengeProgress } from './EndlessMetaObjectives';

const STORAGE_KEY = 'tlr_daily_challenge_progress_v1';

export interface DailyChallengeView {
    id: string;
    title: string;
    metric: ChallengeMetric;
    target: number;
    progress: number;
    rewardGenes: number;
    completed: boolean;
}

const emptyProgress = (dateKey: string): ChallengeProgress => ({ dateKey, progress: {}, claimed: [] });

export class DailyChallengeTracker {
    private state: ChallengeProgress;
    private challengeCache: { dateKey: string; challenges: ReturnType<typeof getDailyChallenges> } | null = null;

    constructor() {
        this.state = this.load();
    }

    private dateKey(): string {
        return new Date().toISOString().slice(0, 10);
    }

    private load(): ChallengeProgress {
        const today = this.dateKey();
        try {
            const parsed = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 'null') as ChallengeProgress | null;
            if (parsed?.dateKey === today && parsed.progress && Array.isArray(parsed.claimed)) return parsed;
        } catch {
            // Corrupt challenge progress starts a clean daily slate.
        }
        return emptyProgress(today);
    }

    private challengesFor(dateKey: string): ReturnType<typeof getDailyChallenges> {
        if (!this.challengeCache || this.challengeCache.dateKey !== dateKey) {
            this.challengeCache = { dateKey, challenges: getDailyChallenges(dateKey) };
        }
        return this.challengeCache.challenges;
    }

    getSnapshot(): DailyChallengeView[] {
        const today = this.dateKey();
        if (this.state.dateKey !== today) this.state = emptyProgress(today);
        return this.challengesFor(today).map(challenge => ({
            ...challenge,
            progress: Math.floor(Math.min(challenge.target, this.state.progress[challenge.id] ?? 0)),
            completed: this.state.claimed.includes(challenge.id),
        }));
    }

    record(metric: ChallengeMetric, amount: number): number {
        const today = this.dateKey();
        if (this.state.dateKey !== today) this.state = emptyProgress(today);
        const safeAmount = Number.isFinite(amount) ? Math.max(0, amount) : 0;
        if (safeAmount <= 0) return 0;

        let reward = 0;
        let changed = false;
        let shouldPersist = false;
        for (const challenge of this.challengesFor(today)) {
            if (challenge.metric !== metric || this.state.claimed.includes(challenge.id)) continue;
            const current = this.state.progress[challenge.id] ?? 0;
            const next = Math.min(challenge.target, metric === 'combo' ? Math.max(current, safeAmount) : current + safeAmount);
            if (next <= current) continue;
            this.state.progress[challenge.id] = next;
            changed = true;
            // Distance arrives from the fixed game loop every frame. Keep the live
            // value precise, but avoid serializing localStorage on every metre.
            if (metric !== 'distance' || Math.floor(next / 25) > Math.floor(current / 25) || next >= challenge.target) shouldPersist = true;
            if (next >= challenge.target) {
                this.state.claimed.push(challenge.id);
                reward += challenge.rewardGenes;
            }
        }
        if (changed && shouldPersist) {
            try { globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch {
                // Gameplay must continue when local storage is unavailable.
            }
            eventBus.emit('challenge:updated', { dateKey: today });
        }
        return reward;
    }
}

export const dailyChallengeTracker = new DailyChallengeTracker();
