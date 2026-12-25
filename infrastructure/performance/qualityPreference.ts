/** Persist manual/auto graphics quality across sessions (localStorage). */

export const QUALITY_PREF_KEY = 'toloverunner_v2_quality';

export type StoredQualityPref = { mode: 'auto' | 'manual'; quality: number };

export function readStoredQualityPref(): StoredQualityPref | null {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(QUALITY_PREF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { mode?: unknown; quality?: unknown };
    const mode = parsed.mode === 'manual' ? 'manual' : parsed.mode === 'auto' ? 'auto' : null;
    const quality = Number(parsed.quality);
    if (mode === null || !Number.isInteger(quality) || quality < 0 || quality > 3) {
      return null;
    }
    return { mode, quality };
  } catch {
    return null;
  }
}

export function writeStoredQualityPref(pref: StoredQualityPref): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') return;
  try {
    window.localStorage.setItem(QUALITY_PREF_KEY, JSON.stringify(pref));
  } catch {
    // Quota / private mode — preference stays in memory only.
  }
}
