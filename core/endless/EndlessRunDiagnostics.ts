export interface EndlessRunSample {
    distance: number;
    speed: number;
    activeObjects: number;
    fps: number;
}

export interface EndlessRunSummary {
    seed: string;
    distance: number;
    score: number;
    reason: 'game_over' | 'classic_finish' | 'abandoned';
    samples: EndlessRunSample[];
}

const MAX_SAMPLES = 128;
const STORAGE_KEY = 'tlr_endless_diagnostics_v1';

export class EndlessRunDiagnostics {
    private seed = '';
    private samples: EndlessRunSample[] = [];

    begin(seed: string): void {
        this.seed = seed;
        this.samples = [];
    }

    record(sample: EndlessRunSample): void {
        if (![sample.distance, sample.speed, sample.activeObjects, sample.fps].every(Number.isFinite)) return;
        const last = this.samples[this.samples.length - 1];
        if (last && sample.distance <= last.distance) return;
        this.samples.push({
            distance: Math.max(0, sample.distance),
            speed: Math.max(0, sample.speed),
            activeObjects: Math.max(0, Math.floor(sample.activeObjects)),
            fps: Math.max(0, sample.fps),
        });
        if (this.samples.length > MAX_SAMPLES) this.samples.shift();
    }

    finish(input: Omit<EndlessRunSummary, 'seed' | 'samples'>): EndlessRunSummary {
        const summary: EndlessRunSummary = {
            ...input,
            seed: this.seed,
            samples: this.samples.slice(),
        };
        try {
            const existing = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? '[]') as EndlessRunSummary[];
            const history = Array.isArray(existing) ? existing : [];
            history.push(summary);
            globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(history.slice(-10)));
        } catch {
            // Diagnostics are best-effort and must never affect game completion.
        }
        return summary;
    }
}
