import { ObjectType } from '../../types';

type ProtectionState = { isImmortalityActive: boolean; isInvincible: boolean; invincibilityTimer: number; isDashing?: boolean };

/** A normal dash is not a back door through a hanging ciliate or a solid wall.
 * A recently hit runner and actual timed power-ups keep their usual protection. */
export function activeHitProtection(type: string | number | undefined, state: ProtectionState) {
    // Nitro is a movement/knockout ability, not a blanket shield. Hazards and
    // low enemies must still deal damage while the dash is active.
    if (state.isDashing) return false;
    if (state.isImmortalityActive) return true;
    if (!state.isInvincible) return false;
    const precision = type === ObjectType.OBSTACLE_SLIDE || type === ObjectType.OBSTACLE_DODGE;
    return !precision || state.invincibilityTimer > 0;
}
