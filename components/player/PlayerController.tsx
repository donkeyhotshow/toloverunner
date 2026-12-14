/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * PlayerController - Pure renderer for the player character.
 * Reads position from store every frame via useStore.getState() to avoid
 * stale closure bugs. Input handling is owned by EnhancedControls (App.tsx).
 *
 * VISUAL ↔ PHYSICS ALIGNMENT (v2.5):
 *   physics.groundY = 0, so physics.position.y = 0 when grounded.
 *   We read the interpolated physics Y directly and apply a model-only
 *   MODEL_Y_OFFSET inside the group so the visual character sits correctly
 *   on the ground without adding offsets to the position logic.
 */

import React from 'react';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { ToonSperm } from './ToonSperm';
import { useStore } from '../../store';
import { getPhysicsStabilizer } from '../../core/physics/PhysicsStabilizer';
import { damp } from '../../utils/damp';

interface PlayerControllerProps {
  visible?: boolean;
  speed?: number;
}

const MODEL_Y_OFFSET = 0.44;
const BOB_AMPLITUDE = 0.035;
const BOB_SPEED = 2.4;

/** Animation state derived from physics velocity + grounded flag. */
export type AnimState = 'run' | 'jump' | 'fall' | 'land';

export const PlayerController: React.FC<PlayerControllerProps> = ({
  visible = true,
  speed = 1.0,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const animStateRef = useRef<AnimState>('run');
  const landSquashRef = useRef(0);
  const lateralTiltRef = useRef(0);
  const isJumping = useStore(s => s.localPlayerState.isJumping);

  useFrame(({ clock }, delta) => {
    const interpolated = getPhysicsStabilizer().getInterpolatedState();
    const storeState = useStore.getState().localPlayerState;

    const physX = interpolated ? interpolated.position.x : storeState.position[0];
    const physY = interpolated ? interpolated.position.y : storeState.position[1];
    const velY  = interpolated ? interpolated.velocity.y  : 0;
    const velX  = interpolated ? interpolated.velocity.x  : 0;
    const onGround = interpolated ? interpolated.isGrounded : !storeState.isJumping;

    const prev = animStateRef.current;
    let next: AnimState;
    if (!onGround && velY > 0.5)       next = 'jump';
    else if (!onGround && velY < -0.5) next = 'fall';
    else                               next = 'run';

    if (prev === 'fall' && onGround) {
      next = 'land';
      landSquashRef.current = 1.0;
    }
    animStateRef.current = next;

    if (landSquashRef.current > 0) {
      landSquashRef.current = Math.max(0, landSquashRef.current - delta * 6.5);
    }

    const targetTilt = THREE.MathUtils.clamp(velX / 12.0, -1, 1);
    lateralTiltRef.current = damp(lateralTiltRef.current, targetTilt, 10, delta);

    if (!groupRef.current) return;
    const visualAlpha = 1 - Math.exp(-16 * Math.min(delta, 1 / 20));
    groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, physX, visualAlpha);

    const bob = onGround
      ? Math.sin(clock.elapsedTime * BOB_SPEED) * BOB_AMPLITUDE
      : 0;

    groupRef.current.position.y = THREE.MathUtils.lerp(
      groupRef.current.position.y,
      physY + MODEL_Y_OFFSET + bob,
      visualAlpha
    );
  });

  if (!visible) return null;

  return (
    <group ref={groupRef} name="PlayerController" frustumCulled={false}>
      <ToonSperm
        speed={speed}
        scale={1}
        isJumping={isJumping}
        animState={animStateRef}
        landSquash={landSquashRef}
        lateralTilt={lateralTiltRef}
      />
    </group>
  );
};

PlayerController.displayName = 'PlayerController';
