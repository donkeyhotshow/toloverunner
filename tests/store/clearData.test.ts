import { describe, expect, it, vi, beforeEach } from 'vitest';
import { createPersistenceSlice } from '../../store/persistenceSlice';

const RESET_KEYS = [
    'tlr_daily_challenge_progress_v1',
    'tlr_achievements_v1',
    'tlr_endless_diagnostics_v1',
    'toloverunner_progression_v1',
    'tlr_leaderboard_v1',
];
const KEPT_KEYS = ['gesture_settings', 'toloverunner_v2_quality'];

describe('clearData', () => {
    beforeEach(() => localStorage.clear());

    it('removes all progress stores (incl. progression and leaderboard) but keeps user settings', () => {
        const reload = vi.fn();
        vi.stubGlobal('location', { ...window.location, reload });
        [...RESET_KEYS, ...KEPT_KEYS].forEach(k => localStorage.setItem(k, 'x'));

        const slice = createPersistenceSlice(vi.fn() as never, (() => ({})) as never, {} as never);
        slice.clearData();

        RESET_KEYS.forEach(k => expect(localStorage.getItem(k), k).toBeNull());
        KEPT_KEYS.forEach(k => expect(localStorage.getItem(k), k).toBe('x'));
        expect(reload).toHaveBeenCalledOnce();
        vi.unstubAllGlobals();
    });
});
