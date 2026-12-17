import { describe, expect, it } from 'vitest';
import { EndlessPerformanceTracker } from '../../../core/endless/EndlessPerformanceTracker';

describe('EndlessPerformanceTracker', () => {
    it('tracks clean, perfect, and hit obstacle resolutions', () => {
        const tracker = new EndlessPerformanceTracker();
        tracker.recordObstaclePassed();
        tracker.recordObstaclePassed(true);
        tracker.recordObstacleHit();
        expect(tracker.getSample()).toEqual({ obstaclesPassed: 3, hitsTaken: 1, perfectActions: 1 });
    });

    it('keeps only the latest twenty outcomes so adaptation responds to recent play', () => {
        const tracker = new EndlessPerformanceTracker();
        for (let i = 0; i < 20; i++) tracker.recordObstacleHit();
        for (let i = 0; i < 20; i++) tracker.recordObstaclePassed(true);
        expect(tracker.getSample()).toEqual({ obstaclesPassed: 20, hitsTaken: 0, perfectActions: 20 });
    });

    it('resets between runs', () => {
        const tracker = new EndlessPerformanceTracker();
        tracker.recordObstacleHit();
        tracker.reset();
        expect(tracker.getSample()).toEqual({ obstaclesPassed: 0, hitsTaken: 0, perfectActions: 0 });
    });
});
