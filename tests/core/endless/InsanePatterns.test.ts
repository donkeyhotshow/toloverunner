import { describe, expect, it } from 'vitest';
import { PATTERNS, PatternDifficulty } from '../../../components/System/PatternDefinitions';

describe('INSANE endless patterns', () => {
    it('contains three all-lane action sequences', () => {
        const ids = PATTERNS.filter(p => p.difficulty === PatternDifficulty.INSANE).map(p => p.id);
        expect(ids).toEqual(expect.arrayContaining(['insane_all_lane_jump_slide','insane_all_lane_slide_jump','insane_jump_slide_jump','insane_slide_jump_slide','insane_jump_slide']));
    });
    it('forces jump/slide action waves across every lane with a readable reaction gap', () => {
        for (const pattern of PATTERNS.filter(p => p.difficulty === PatternDifficulty.INSANE)) {
            const actionItems = pattern.items.filter(item => item.type === 'OBSTACLE_JUMP' || item.type === 'OBSTACLE_SLIDE');
            const waves = [...new Set(actionItems.map(item => item.zOffset))].sort((a,b) => a-b);
            expect(waves.length).toBeGreaterThanOrEqual(2);
            for (const wave of waves) {
                const lanes = actionItems.filter(item => item.zOffset === wave).map(item => item.lane).sort((a,b) => a-b);
                expect(lanes).toEqual([-1, 0, 1]);
            }
            for (let i=1;i<waves.length;i++) expect(waves[i]! - waves[i-1]!).toBeGreaterThanOrEqual(42);
        }
    });
});
