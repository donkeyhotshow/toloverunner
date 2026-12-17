import { describe, expect, it } from 'vitest';
import { EndlessPerformanceTracker } from '../../../core/endless/EndlessPerformanceTracker';

describe('EndlessPerformanceTracker', () => {
    it('tracks clean, perfect, and hit obstacle resolutions', () => {
        const tracker = new EndlessPerformanceTracker();
        tracker.recordObstaclePassed();
        tracker.recordObstaclePassed(true);
        tracker.recordObstacleHit();
        expect(tracker.getSample()).toEqual({ obstaclesResolved: 3, hitsTaken: 1, perfectActions: 1 });
    });

    it('keeps only the latest twenty outcomes so adaptation responds to recent play', () => {
        const tracker = new EndlessPerformanceTracker();
        for (let i = 0; i < 20; i++) tracker.recordObstacleHit();
        for (let i = 0; i < 20; i++) tracker.recordObstaclePassed(true);
        expect(tracker.getSample()).toEqual({ obstaclesResolved: 20, hitsTaken: 0, perfectActions: 20 });
    });

    it('resets between runs', () => {
        const tracker = new EndlessPerformanceTracker();
        tracker.recordObstacleHit();
        tracker.reset();
        expect(tracker.getSample()).toEqual({ obstaclesResolved: 0, hitsTaken: 0, perfectActions: 0 });
    });
    it('counts one resolution per obstacle even when hit and pass callbacks both fire', () => {
        const tracker = new EndlessPerformanceTracker();
        tracker.recordObstacleHit('obstacle-1');
        tracker.recordObstaclePassed(false, 'obstacle-1');
        expect(tracker.getSample()).toEqual({ obstaclesResolved: 1, hitsTaken: 1, perfectActions: 0 });
    });

    it('upgrades an ordinary pass to perfect without adding a second outcome', () => {
        const tracker = new EndlessPerformanceTracker();
        tracker.recordObstaclePassed(false, 'obstacle-2');
        tracker.recordObstaclePassed(true, 'obstacle-2');
        expect(tracker.getSample()).toEqual({ obstaclesResolved: 1, hitsTaken: 0, perfectActions: 1 });
    });

    it('keeps the deduplication window bounded to the latest twenty outcomes', () => {
        const tracker = new EndlessPerformanceTracker();
        for (let i = 0; i < 25; i++) tracker.recordObstaclePassed(false, `obstacle-${i}`);
        expect(tracker.getSample()).toEqual({ obstaclesResolved: 20, hitsTaken: 0, perfectActions: 0 });
        tracker.recordObstaclePassed(true, 'obstacle-0');
        expect(tracker.getSample()).toEqual({ obstaclesResolved: 20, hitsTaken: 0, perfectActions: 1 });
    });

});
