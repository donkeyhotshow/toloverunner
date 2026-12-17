/**
 * Rolling, run-local obstacle outcomes used by endless difficulty adaptation.
 * A bounded window prevents one early mistake from being diluted by a very long run.
 */
import type { EndlessPerformanceSample } from './EndlessDifficultyDirector';

type Outcome = { hit: boolean; perfect: boolean };
const WINDOW_SIZE = 20;

export class EndlessPerformanceTracker {
    private outcomes: Outcome[] = [];

    recordObstaclePassed(perfect = false): void {
        this.push({ hit: false, perfect });
    }

    recordObstacleHit(): void {
        // A collision resolves an obstacle attempt even though it was not passed cleanly.
        this.push({ hit: true, perfect: false });
    }

    getSample(): EndlessPerformanceSample {
        return {
            obstaclesPassed: this.outcomes.length,
            hitsTaken: this.outcomes.reduce((count, outcome) => count + Number(outcome.hit), 0),
            perfectActions: this.outcomes.reduce((count, outcome) => count + Number(outcome.perfect), 0),
        };
    }

    reset(): void {
        this.outcomes = [];
    }

    private push(outcome: Outcome): void {
        this.outcomes.push(outcome);
        if (this.outcomes.length > WINDOW_SIZE) this.outcomes.shift();
    }
}

export const endlessPerformanceTracker = new EndlessPerformanceTracker();
