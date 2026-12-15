import { ObjectType } from '../../types';
import { RUNNER_HAZARDS } from './runnerHazards';

export const WEAK_BACTERIUM = { color: '#ffbd62', ...RUNNER_HAZARDS.weak } as const;

export function canKnockOutWithSlide(enemy: ObjectType, sliding: boolean, grounded: boolean) {
    return enemy === ObjectType.BACTERIA_HAPPY && sliding && grounded;
}
