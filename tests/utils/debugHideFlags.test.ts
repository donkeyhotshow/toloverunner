import { describe, it, expect } from 'vitest';
import { parseDebugHideFlags } from '../../utils/debugHideFlags';

const p = (s: string) => [...parseDebugHideFlags(s)].sort();

describe('parseDebugHideFlags', () => {
    it('no param -> empty', () => { expect(p('')).toEqual([]); expect(p('?foo=1')).toEqual([]); });
    it('empty hide= -> empty', () => expect(p('?hide=')).toEqual([]));
    it('single key', () => expect(p('?hide=shadow')).toEqual(['shadow']));
    it('multiple keys', () => expect(p('?hide=shadow,ink,egg,cues')).toEqual(['cues', 'egg', 'ink', 'shadow']));
    it('trims spaces', () => expect(p('?hide=%20shadow%20,%20ink')).toEqual(['ink', 'shadow']));
    it('case-insensitive', () => expect(p('?hide=SHADOW,Ink')).toEqual(['ink', 'shadow']));
    it('ignores unknown and empty entries', () => expect(p('?hide=foo,,egg,,bar')).toEqual(['egg']));
    it('dedupes', () => expect(parseDebugHideFlags('?hide=ink,INK,ink').size).toBe(1));
});
