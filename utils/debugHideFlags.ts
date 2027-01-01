/**
 * Диагностика iPhone WebKit: `?hide=shadow,ink,egg,cues` скрывает подозрительные слои.
 * Только видимость/unmount — без изменения шейдеров, материалов, физики и логики.
 * Без параметра `hide` все флаги = false (поведение как обычно).
 */
export type DebugHideFlag = 'shadow' | 'ink' | 'egg' | 'cues';

const KNOWN: ReadonlySet<string> = new Set<DebugHideFlag>(['shadow', 'ink', 'egg', 'cues']);

export function parseDebugHideFlags(search: string): ReadonlySet<DebugHideFlag> {
    const out = new Set<DebugHideFlag>();
    const raw = new URLSearchParams(search).get('hide');
    if (!raw) return out;
    for (const part of raw.split(',')) {
        const key = part.trim().toLowerCase();
        if (KNOWN.has(key)) out.add(key as DebugHideFlag);
    }
    return out;
}

let cached: ReadonlySet<DebugHideFlag> | null = null;

export function isHidden(flag: DebugHideFlag): boolean {
    if (!cached) {
        cached = parseDebugHideFlags(typeof window !== 'undefined' ? window.location.search : '');
    }
    return cached.has(flag);
}
