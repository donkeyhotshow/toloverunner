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
import { GameStatus } from '../../types';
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
  const slidingRef = useRef(false);
  const lastX = useRef<number | null>(null);
  const lastGrounded = useRef(true);
  const animationTime = useRef(0);
  const groundOffset = useRef(MODEL_Y_OFFSET);
  const frozen = useStore(s => s.status === GameStatus.PAUSED);

  useFrame((_, rawDelta) => {
    if (frozen || !groupRef.current) return;
    const delta = Math.min(rawDelta, 1 / 20);
    animationTime.current += delta;
    const interpolated = getPhysicsStabilizer().getInterpolatedState();
    const storeState = useStore.getState().localPlayerState;

    const physX = interpolated ? interpolated.position.x : storeState.position[0];
    const physY = interpolated ? interpolated.position.y : storeState.position[1];
    const velY  = interpolated ? interpolated.velocity.y  : 0;
    const velX = lastX.current !== null && delta > 0 ? (physX - lastX.current) / delta : 0;
    lastX.current = physX;
    slidingRef.current = storeState.isSliding;
    const onGround = interpolated ? interpolated.isGrounded : !storeState.isJumping;

    if (onGround && !lastGrounded.current) landSquashRef.current = 1;
    lastGrounded.current = onGround;
    animStateRef.current = onGround ? 'run' : velY >= 0 ? 'jump' : 'fall';

    if (landSquashRef.current > 0) {
      landSquashRef.current = Math.max(0, landSquashRef.current - delta * 6.5);
    }

    const targetTilt = THREE.MathUtils.clamp(velX / 12.0, -1, 1);
    lateralTiltRef.current = damp(lateralTiltRef.current, targetTilt, 10, delta);

    const bob = onGround && !slidingRef.current
      ? Math.sin(animationTime.current * BOB_SPEED) * BOB_AMPLITUDE
      : 0;

    // Physics already supplies interpolated coordinates. Do not smooth them a
    // second time, or the visible avatar trails its actual collision position.
    groupRef.current.position.x = physX;
    groundOffset.current = damp(groundOffset.current, slidingRef.current ? 0.27 : MODEL_Y_OFFSET, 24, delta);
    groupRef.current.position.y = physY + groundOffset.current + bob;
  });

  if (!visible) return null;

  return (
    <group ref={groupRef} name="PlayerController" position={[0, MODEL_Y_OFFSET, 0]} frustumCulled={false}>
      <ToonSperm
        speed={speed}
        scale={1}
        sliding={slidingRef}
        frozen={frozen}
        animState={animStateRef}
        landSquash={landSquashRef}
        lateralTilt={lateralTiltRef}
      />
    </group>
  );
};

PlayerController.displayName = 'PlayerController';
