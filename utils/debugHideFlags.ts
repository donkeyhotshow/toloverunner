/**
 * iPhone WebKit isolation: `?hide=shadow,ink,egg,cues` toggles suspect layers.
 * Visibility / visible=false only — no shaders, materials, physics, or finish logic.
 *
 * Enabled only in DEV or Vercel Preview (not production host).
 * Without `hide` (or when disabled), every flag is false — same as main.
 */
export type DebugHideFlag = 'shadow' | 'ink' | 'egg' | 'cues';

const KNOWN: ReadonlySet<string> = new Set<DebugHideFlag>(['shadow', 'ink', 'egg', 'cues']);

export function parseDebugHideFlags(search: string): ReadonlySet<DebugHideFlag> {
    const out = new Set<DebugHideFlag>();
    const raw = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('hide');
    if (!raw) return out;
    for (const part of raw.split(',')) {
        const key = part.trim().toLowerCase();
        if (KNOWN.has(key)) out.add(key as DebugHideFlag);
    }
    return out;
}

/** DEV or Vercel preview — never production deployment. */
export function isDebugHideAllowed(
    env: { DEV?: boolean; PROD?: boolean; VITE_VERCEL_ENV?: string; VITE_VQA_EXPOSE_STORE?: string } = import.meta.env,
    hostname = typeof window !== 'undefined' ? window.location.hostname : '',
): boolean {
    const normalizedHostname = hostname.toLowerCase().replace(/\.$/, '');
    // Never enable diagnostics on the known production deployment, even if env is misconfigured.
    if (normalizedHostname === 'toloverunner-delta.vercel.app') return false;
    if (env.DEV) return true;
    // CI serves the explicitly enabled QA build on loopback; never expose this on a public host.
    if (env.VITE_VQA_EXPOSE_STORE === '1' && ['localhost', '127.0.0.1', '[::1]'].includes(normalizedHostname)) return true;
    const vercelEnv = (env.VITE_VERCEL_ENV || '').toLowerCase();
    if (vercelEnv) return vercelEnv === 'preview' || vercelEnv === 'development';
    // Fallback for Vercel branch aliases when VITE_VERCEL_ENV is not exposed to the client.
    return normalizedHostname.endsWith('.vercel.app') && normalizedHostname.includes('-git-');
}

let cachedSearch: string | null = null;
let cachedFlags: ReadonlySet<DebugHideFlag> = new Set();
let cachedAllowed: boolean | null = null;

function refreshCache(): void {
    if (typeof window === 'undefined') {
        cachedSearch = '';
        cachedFlags = new Set();
        cachedAllowed = false;
        return;
    }
    const search = window.location.search;
    if (cachedSearch === search && cachedAllowed !== null) return;
    cachedSearch = search;
    cachedAllowed = isDebugHideAllowed();
    cachedFlags = cachedAllowed ? parseDebugHideFlags(search) : new Set();
}

/** Test helper — clears module cache between cases. */
export function resetDebugHideCacheForTests(): void {
    cachedSearch = null;
    cachedFlags = new Set();
    cachedAllowed = null;
}

export function isHidden(flag: DebugHideFlag): boolean {
    refreshCache();
    return cachedFlags.has(flag);
}
