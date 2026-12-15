import { expect, it } from 'vitest';
import { visualDelta, easeInOut } from '../../../utils/visualTime';
import { getRunnerPhase } from '../../../components/player/runnerPose';

it('never jumps an entire beat after a tab resume or passes invalid deltas to a pose', () => {
    expect(visualDelta(7)).toBeCloseTo(1 / 15);
    expect(visualDelta(1 / 60)).toBeCloseTo(1 / 60);
    expect(visualDelta(NaN)).toBe(0);
    expect(visualDelta(-1)).toBe(0);
    expect(easeInOut(-1)).toBe(0);
    expect(easeInOut(2)).toBe(1);
});

it('does not switch the hero repeatedly between rising and falling near the apex', () => {
    expect(getRunnerPhase(false, -.08, 'jump')).toBe('jump');
    expect(getRunnerPhase(false, -.6, 'jump')).toBe('fall');
    expect(getRunnerPhase(false, .12, 'fall')).toBe('fall');
    expect(getRunnerPhase(true, 0, 'fall')).toBe('run');
});
