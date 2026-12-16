import { describe, expect, it } from 'vitest';
import { EndlessRunDiagnostics } from '../../../core/endless/EndlessRunDiagnostics';

describe('EndlessRunDiagnostics', () => {
    it('keeps a bounded monotonic sample window and captures the run seed', () => {
        const recorder = new EndlessRunDiagnostics();
        recorder.begin('replay-seed');
        for (let distance = 0; distance < 30000; distance += 100) {
            recorder.record({ distance, speed: 22, activeObjects: 45, fps: 60 });
        }
        const summary = recorder.finish({ distance: 30000, score: 9000, reason: 'game_over' });
        expect(summary.seed).toBe('replay-seed');
        expect(summary.samples).toHaveLength(128);
        expect(summary.samples[0]!.distance).toBeGreaterThan(0);
        expect(summary.samples[summary.samples.length - 1]!.distance).toBe(29900);
    });

    it('ignores invalid and out-of-order samples', () => {
        const recorder = new EndlessRunDiagnostics();
        recorder.begin('seed');
        recorder.record({ distance: 10, speed: 10, activeObjects: 1, fps: 60 });
        recorder.record({ distance: 9, speed: 10, activeObjects: 1, fps: 60 });
        recorder.record({ distance: Number.NaN, speed: 10, activeObjects: 1, fps: 60 });
        const summary = recorder.finish({ distance: 10, score: 1, reason: 'abandoned' });
        expect(summary.samples).toHaveLength(1);
    });
});
