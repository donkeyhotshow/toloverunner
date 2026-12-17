/**
 * Rolling, run-local obstacle outcomes used by endless difficulty adaptation.
 * The sample is bounded to the latest 20 resolved obstacles.
 */
import type { EndlessPerformanceSample } from './EndlessDifficultyDirector';

type Outcome = { id?: string; hit: boolean; perfect: boolean };
const WINDOW_SIZE = 20;

export class EndlessPerformanceTracker {
    private outcomes: Outcome[] = [];

    recordObstaclePassed(perfect = false, obstacleId?: string): void {
        this.push({ id: obstacleId, hit: false, perfect });
    }

    recordObstacleHit(obstacleId?: string): void {
        this.push({ id: obstacleId, hit: true, perfect: false });
    }

    getSample(): EndlessPerformanceSample {
        return {
            obstaclesResolved: this.outcomes.length,
            hitsTaken: this.outcomes.reduce((count, outcome) => count + Number(outcome.hit), 0),
            perfectActions: this.outcomes.reduce((count, outcome) => count + Number(outcome.perfect), 0),
        };
    }

    reset(): void {
        this.outcomes = [];
    }

    private push(outcome: Outcome): void {
        if (outcome.id !== undefined) {
            const existingIndex = this.outcomes.findIndex(item => item.id === outcome.id);
            if (existingIndex >= 0) {
                const existing = this.outcomes[existingIndex];
                if (!existing) return;
                // Keep one resolution per obstacle. A hit always wins; a later
                // slide/jump confirmation may upgrade an ordinary pass to perfect.
                if (outcome.hit && !existing.hit) {
                    this.outcomes[existingIndex] = { ...existing, hit: true, perfect: false };
                } else if (outcome.perfect && !existing.hit) {
                    this.outcomes[existingIndex] = { ...existing, perfect: true };
                }
                return;
            }
        }

        this.outcomes.push(outcome);
        if (this.outcomes.length > WINDOW_SIZE) this.outcomes.shift();
    }
}

export const endlessPerformanceTracker = new EndlessPerformanceTracker();
