import { ObjectType } from '../../types';

type ProtectionState = { isImmortalityActive: boolean; isInvincible: boolean; invincibilityTimer: number };

/** A normal dash is not a back door through a hanging ciliate or a solid wall.
 * A recently hit runner and actual timed power-ups keep their usual protection. */
export function activeHitProtection(type: string | number | undefined, state: ProtectionState) {
    if (state.isImmortalityActive) return true;
    if (!state.isInvincible) return false;
    const precision = type === ObjectType.OBSTACLE_SLIDE || type === ObjectType.OBSTACLE_DODGE;
    return !precision || state.invincibilityTimer > 0;
}
