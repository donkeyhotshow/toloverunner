import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../infrastructure/performance/PerformanceManager', () => ({
    QualityLevel: { LOW: 0 },
    getPerformanceManager: () => ({
        getMetrics: () => ({ fps: 60 }),
        setQuality: vi.fn(),
        stop: vi.fn(),
        start: vi.fn(),
    }),
}));

import { RestoreSys } from '../../infrastructure/stability/RestoreSys';

describe('RestoreSys storage safety', () => {
    afterEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        vi.restoreAllMocks();
    });

    it('preserves every localStorage and sessionStorage entry during recovery', () => {
        const localEntries = [
            ['toloverunner_v2', '{"save":"player"}'],
            ['toloverunner_progression_v1', '{"xp":42}'],
            ['tlr_daily_challenge_progress_v1', '{"streak":3}'],
            ['tlr_leaderboard_v1', '[{"score":900}]'],
            ['tlr_endless_upgrades_v1', '{"nitro":2}'],
            ['tlr_achievements_v1', '{"firstRun":true}'],
            ['toloverunner:settings', '{"quality":"high"}'],
            ['unrelated-app-data', 'keep-me'],
        ] as const;
        const sessionEntries = [
            ['active-run', '{"distance":120}'],
            ['temporary-user-state', 'keep-session'],
        ] as const;

        localEntries.forEach(([key, value]) => localStorage.setItem(key, value));
        sessionEntries.forEach(([key, value]) => sessionStorage.setItem(key, value));

        const restore = new RestoreSys({ restoreCooldown: 0 });
        expect(restore.attemptRestore(10)).toBe(true);

        for (const [key, value] of localEntries) {
            expect(localStorage.getItem(key), key).toBe(value);
        }
        for (const [key, value] of sessionEntries) {
            expect(sessionStorage.getItem(key), key).toBe(value);
        }
    });
});
