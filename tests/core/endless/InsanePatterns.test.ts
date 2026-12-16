import { describe, expect, it } from 'vitest';
import { PATTERNS, PatternDifficulty } from '../../../components/System/PatternDefinitions';

describe('INSANE endless patterns', () => {
    it('contains three all-lane action sequences', () => {
        const ids = PATTERNS.filter(p => p.difficulty === PatternDifficulty.INSANE).map(p => p.id);
        expect(ids).toEqual(expect.arrayContaining(['insane_all_lane_jump_slide','insane_all_lane_slide_jump','insane_jump_slide_jump']));
    });
    it('spaces successive action waves by at least 42 metres', () => {
        for (const pattern of PATTERNS.filter(p => p.difficulty === PatternDifficulty.INSANE)) {
            const waves = [...new Set(pattern.items.filter(item => item.type.startsWith('OBSTACLE_')).map(item => item.zOffset))].sort((a,b) => a-b);
            for (let i=1;i<waves.length;i++) expect(waves[i]! - waves[i-1]!).toBeGreaterThanOrEqual(42);
        }
    });
});
