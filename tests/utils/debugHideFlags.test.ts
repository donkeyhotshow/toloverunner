import { describe, it, expect, beforeEach } from 'vitest';
import {
    parseDebugHideFlags,
    isDebugHideAllowed,
    isHidden,
    resetDebugHideCacheForTests,
} from '../../utils/debugHideFlags';

const p = (s: string) => [...parseDebugHideFlags(s)].sort();

describe('parseDebugHideFlags', () => {
    it('no param -> empty', () => {
        expect(p('')).toEqual([]);
        expect(p('?foo=1')).toEqual([]);
    });
    it('empty hide= -> empty', () => expect(p('?hide=')).toEqual([]));
    it('single key', () => expect(p('?hide=shadow')).toEqual(['shadow']));
    it('multiple keys', () => expect(p('?hide=shadow,ink,egg,cues')).toEqual(['cues', 'egg', 'ink', 'shadow']));
    it('trims spaces', () => expect(p('?hide=%20shadow%20,%20ink')).toEqual(['ink', 'shadow']));
    it('case-insensitive', () => expect(p('?hide=SHADOW,Ink')).toEqual(['ink', 'shadow']));
    it('ignores unknown and empty entries', () => expect(p('?hide=foo,,egg,,bar')).toEqual(['egg']));
    it('dedupes', () => expect(parseDebugHideFlags('?hide=ink,INK,ink').size).toBe(1));
    it('accepts search without leading ?', () => expect(p('hide=egg')).toEqual(['egg']));
});

describe('isDebugHideAllowed', () => {
    it('allows DEV', () => expect(isDebugHideAllowed({ DEV: true, PROD: false }, 'localhost')).toBe(true));
    it('allows vercel preview env', () =>
        expect(isDebugHideAllowed({ DEV: false, PROD: true, VITE_VERCEL_ENV: 'preview' }, 'x.vercel.app')).toBe(true));
    it('blocks the actual production deployment even without Vercel env metadata', () =>
        expect(isDebugHideAllowed({ DEV: false, PROD: true }, 'toloverunner-delta.vercel.app')).toBe(false));
    it('blocks the actual production deployment even if preview metadata is misconfigured', () =>
        expect(isDebugHideAllowed({ DEV: false, PROD: true, VITE_VERCEL_ENV: 'preview' }, 'toloverunner-delta.vercel.app')).toBe(false));
    it('blocks production environment on a non-preview hostname', () =>
        expect(isDebugHideAllowed({ DEV: false, PROD: true, VITE_VERCEL_ENV: 'production' }, 'toloverunner.vercel.app')).toBe(false));
    it('allows branch preview hostname', () =>
        expect(isDebugHideAllowed({ DEV: false, PROD: true }, 'toloverunner-git-fix-xxx.vercel.app')).toBe(true));
    it('allows the explicitly enabled QA build on loopback for CI E2E', () =>
        expect(isDebugHideAllowed({ DEV: false, PROD: true, VITE_VQA_EXPOSE_STORE: '1' }, 'localhost')).toBe(true));
    it('does not allow the QA flag to enable diagnostics on a public production host', () =>
        expect(isDebugHideAllowed({ DEV: false, PROD: true, VITE_VQA_EXPOSE_STORE: '1' }, 'toloverunner.example.com')).toBe(false));
});

describe('isHidden cache + URL change', () => {
    beforeEach(() => {
        resetDebugHideCacheForTests();
    });

    it('returns false when window has no hide', () => {
        expect(isHidden('shadow')).toBe(false);
    });
});
