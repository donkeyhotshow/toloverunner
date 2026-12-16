/**
 * Mode-separated local records. Kept outside the legacy save payload so existing
 * v3 saves remain readable and the two run types never overwrite one another.
 */
export type RunModeRecordKey = 'CLASSIC_3KM' | 'ENDLESS';
export interface ModeRunRecord { runs: number; wins: number; bestScore: number; bestDistance: number; }
export type ModeRunRecords = Record<RunModeRecordKey, ModeRunRecord>;

export const EMPTY_MODE_RUN_RECORDS: ModeRunRecords = {
    CLASSIC_3KM: { runs: 0, wins: 0, bestScore: 0, bestDistance: 0 },
    ENDLESS: { runs: 0, wins: 0, bestScore: 0, bestDistance: 0 },
};

export function updateModeRunRecord(
    records: ModeRunRecords,
    mode: RunModeRecordKey,
    run: { score: number; distance: number; won: boolean },
): ModeRunRecords {
    const current = records[mode];
    const score = Number.isFinite(run.score) ? Math.max(0, Math.floor(run.score)) : 0;
    const distance = Number.isFinite(run.distance) ? Math.max(0, Math.floor(run.distance)) : 0;
    return {
        ...records,
        [mode]: {
            runs: current.runs + 1,
            wins: current.wins + Number(run.won),
            bestScore: Math.max(current.bestScore, score),
            bestDistance: Math.max(current.bestDistance, distance),
        },
    };
}

const STORAGE_KEY = 'tlr_mode_run_records_v1';
export class ModeRunRecordStore {
    read(): ModeRunRecords {
        try {
            const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
            if (!raw) return EMPTY_MODE_RUN_RECORDS;
            const parsed = JSON.parse(raw) as Partial<ModeRunRecords>;
            return {
                CLASSIC_3KM: { ...EMPTY_MODE_RUN_RECORDS.CLASSIC_3KM, ...(parsed.CLASSIC_3KM ?? {}) },
                ENDLESS: { ...EMPTY_MODE_RUN_RECORDS.ENDLESS, ...(parsed.ENDLESS ?? {}) },
            };
        } catch {
            return EMPTY_MODE_RUN_RECORDS;
        }
    }

    record(mode: RunModeRecordKey, run: { score: number; distance: number; won: boolean }): ModeRunRecords {
        const next = updateModeRunRecord(this.read(), mode, run);
        try { globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {
            // Storage restrictions must never interrupt gameplay.
        }
        return next;
    }
}
export const modeRunRecordStore = new ModeRunRecordStore();
