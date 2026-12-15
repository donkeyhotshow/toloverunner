import { ObjectType } from '../../types';

export const WEAK_BACTERIUM = { color: '#ffbd62', width: 1.26, height: 0.66, halfDepth: 0.44 } as const;

export function canKnockOutWithSlide(enemy: ObjectType, sliding: boolean, grounded: boolean) {
    return enemy === ObjectType.BACTERIA_HAPPY && sliding && grounded;
}
