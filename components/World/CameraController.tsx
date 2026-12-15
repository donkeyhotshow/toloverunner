/**
 * CameraController
 * Uses projection mathematics to guarantee player stays at fixed screen position.
 * Subscribes to game events via eventBus only (no window events).
 * FOV dynamically reacts to gameplay speed for sense of velocity.
 * MVP: slight Y follow on jump so air time is readable.
 */

import React, { useRef, useEffect } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useThree } from '@react-three/fiber';
import { Vector3, PerspectiveCamera, MathUtils } from 'three';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { getPhysicsStabilizer } from '../../core/physics/PhysicsStabilizer';
import { useCameraShake } from '../../store/cameraShakeStore';
import { eventBus } from '../../utils/eventBus';
import { GAMEPLAY_CONFIG, RUN_SPEED_BASE } from '../../constants';
import { damp, dampVec3 } from '../../utils/damp';
import { RUNNER_CHASE } from '../player/runnerOpening';

const CAMERA_CONFIG = {
  FIXED_SCREEN_X: 0.0,
  FIXED_SCREEN_Y: -0.2,

  BASE_DISTANCE: RUNNER_CHASE.z,
  BOOST_DISTANCE: 9.5,
  DASH_DISTANCE: 11,

  HEIGHT_OFFSET: RUNNER_CHASE.y,
  BOOST_HEIGHT_OFFSET: 2.9,
  /** How much camera lifts with player Y while airborne (0..1) */
  AIR_Y_FOLLOW: 0.45,

  BASE_FOV: RUNNER_CHASE.fov,
  MAX_FOV: 70,
  DASH_FOV: 74,
  BOOST_FOV: 68,

  POSITION_LERP: 5.5,
  FOV_LERP: 2.8,
  MAX_LATERAL_OFFSET: 1.25,
  MAX_SHAKE: 0.08,

  LOOK_AHEAD: 5.0
};

const CameraController: React.FC = () => {
  const { camera } = useThree();
  const reduceMotion = useReducedMotion();
  const dutchTilt = useRef(0);
  const targetDutchTilt = useRef(0);
  const dutchResetTimerA = useRef(0);
  const dutchResetTimerB = useRef(0);
  const impactLag = useRef(0);
  const playerPosRef = useRef(new Vector3());
  const currentPos = useRef(new Vector3());
  const cameraInitialized = useRef(false);
  const targetPos = useRef(new Vector3());
  const shakeDirection = useRef(new Vector3());
  const lookAtTarget = useRef(new Vector3());

  const calculateCameraPosition = (playerPos: Vector3, distance: number, heightOffset: number) => {
    const lateralTarget = MathUtils.clamp(
      playerPos.x * 0.22,
      -CAMERA_CONFIG.MAX_LATERAL_OFFSET,
      CAMERA_CONFIG.MAX_LATERAL_OFFSET
    );
    // Follow player height slightly in air so jumps read on screen
    const airLift = Math.max(0, playerPos.y) * CAMERA_CONFIG.AIR_Y_FOLLOW;
    targetPos.current.set(
      lateralTarget,
      heightOffset + airLift,
      playerPos.z + distance
    );
  };

  useEffect(() => {
    const unsubShake = eventBus.on('system:screen-shake', ({ intensity, duration }) => {
      useCameraShake.getState().shake(intensity, duration);
    });
    const unsubHit = eventBus.on('player:hit', () => {
      useCameraShake.getState().shake(0.22, 0.18);
      impactLag.current = 1.0;
    });
    const unsubCollect = eventBus.on('player:collect', () => {
      useCameraShake.getState().shake(0.08, 0.08);
    });
    const unsubGraze = eventBus.on('player:graze', () => {
      useCameraShake.getState().shake(0.2, 0.2);
    });
    const unsubFear = eventBus.on('player:fear', () => {
      useCameraShake.getState().shake(0.15, 0.15);
      targetDutchTilt.current = (Math.random() > 0.5 ? 1 : -1) * 0.05;
      dutchResetTimerA.current = 0.15;
    });
    const unsubAttackUp = eventBus.on('combat:attack_up', () => {
      targetDutchTilt.current = (Math.random() > 0.5 ? 1 : -1) * 0.15;
      dutchResetTimerA.current = 0.2;
    });
    const unsubAttackDown = eventBus.on('combat:attack_down', () => {
      targetDutchTilt.current = (Math.random() > 0.5 ? 1 : -1) * 0.15;
      dutchResetTimerA.current = 0.2;
    });
    const unsubCombo = eventBus.on('combat:combo_milestone', () => {
      targetDutchTilt.current = (Math.random() > 0.5 ? 1 : -1) * 0.25;
      useCameraShake.getState().shake(0.5, 0.3);
      dutchResetTimerB.current = 0.4;
    });

    return () => {
      unsubHit();
      unsubShake();
      unsubCollect();
      unsubGraze();
      unsubFear();
      unsubAttackUp();
      unsubAttackDown();
      unsubCombo();
    };
  }, []);

  useEffect(() => {
    const updateCamera = (delta: number, _time: number) => {
      const state = useStore.getState();
      const { status, localPlayerState } = state;

      const isIngameState =
        status === GameStatus.MENU ||
        status === GameStatus.PLAYING ||
        status === GameStatus.PAUSED ||
        status === GameStatus.GAME_OVER;

      if (!isIngameState) return;
      if (status === GameStatus.PAUSED) return;

      dutchTilt.current = damp(dutchTilt.current, targetDutchTilt.current, 10, delta);

      if (dutchResetTimerA.current > 0) {
        dutchResetTimerA.current -= delta;
        if (dutchResetTimerA.current <= 0) {
          dutchResetTimerA.current = 0;
          targetDutchTilt.current = 0;
        }
      }
      if (dutchResetTimerB.current > 0) {
        dutchResetTimerB.current -= delta;
        if (dutchResetTimerB.current <= 0) {
          dutchResetTimerB.current = 0;
          targetDutchTilt.current = 0;
        }
      }

      impactLag.current = Math.max(0, impactLag.current - delta * 3.0);

      const physicsStabilizer = getPhysicsStabilizer();
      const interpolated = physicsStabilizer.getInterpolatedState();

      playerPosRef.current.set(
        localPlayerState.position[0],
        localPlayerState.position[1],
        localPlayerState.position[2]
      );
      if (interpolated) {
        playerPosRef.current.set(interpolated.position.x, interpolated.position.y, interpolated.position.z);
      }
      const playerPos = playerPosRef.current;

      const gameState = useStore.getState();
      const targetDistance = gameState.isDashing
        ? CAMERA_CONFIG.DASH_DISTANCE
        : gameState.speedBoostActive
          ? CAMERA_CONFIG.BOOST_DISTANCE
          : CAMERA_CONFIG.BASE_DISTANCE;
      const targetHeightOffset = gameState.speedBoostActive
        ? CAMERA_CONFIG.BOOST_HEIGHT_OFFSET
        : CAMERA_CONFIG.HEIGHT_OFFSET;

      let targetFOV: number;
      if (gameState.isDashing) {
        targetFOV = CAMERA_CONFIG.DASH_FOV;
      } else if (gameState.speedBoostActive) {
        targetFOV = CAMERA_CONFIG.BOOST_FOV;
      } else {
        const speedRange = Math.max(1, GAMEPLAY_CONFIG.MAX_SPEED - RUN_SPEED_BASE);
        const speedT = Math.min(1, Math.max(0, (gameState.speed - RUN_SPEED_BASE) / speedRange));
        targetFOV = CAMERA_CONFIG.BASE_FOV + speedT * (CAMERA_CONFIG.MAX_FOV - CAMERA_CONFIG.BASE_FOV);
      }

      calculateCameraPosition(playerPos, targetDistance, targetHeightOffset);

      // Start in the chase position, not inside the character at the origin.
      if (!cameraInitialized.current) {
        currentPos.current.copy(targetPos.current);
        cameraInitialized.current = true;
      } else {
        dampVec3(currentPos.current, targetPos.current, 25.0, delta);
      }

      const shakeMag = useCameraShake.getState().update(delta);
      if (shakeMag > 0 && !reduceMotion) {
        if (shakeDirection.current.lengthSq() === 0) {
          shakeDirection.current.set(
            (Math.random() - 0.5) * 2,
            (Math.random() - 0.5) * 2,
            0
          ).normalize();
        }
        shakeDirection.current.multiplyScalar(
          Math.min(shakeMag * 0.08, CAMERA_CONFIG.MAX_SHAKE) / Math.max(shakeDirection.current.length(), 0.0001)
        );
      } else {
        shakeDirection.current.set(0, 0, 0);
      }

      camera.position.copy(currentPos.current).add(shakeDirection.current);

      const perspectiveCamera = camera as PerspectiveCamera;
      if (perspectiveCamera.isPerspectiveCamera) {
        perspectiveCamera.fov = damp(
          perspectiveCamera.fov,
          targetFOV,
          CAMERA_CONFIG.FOV_LERP,
          delta
        );
        perspectiveCamera.updateProjectionMatrix();
      }

      // Look ahead; lift look target slightly with player height for air reads
      lookAtTarget.current.set(
        currentPos.current.x,
        RUNNER_CHASE.targetY + Math.max(0, playerPos.y) * 0.25,
        currentPos.current.z - RUNNER_CHASE.aimDepth
      );
      camera.lookAt(lookAtTarget.current);
      if (!reduceMotion) camera.rotation.z += dutchTilt.current;
    };

    registerGameLoopCallback('lateUpdate', updateCamera);
    return () => unregisterGameLoopCallback('lateUpdate', updateCamera);
  }, [camera, reduceMotion]);

  return null;
};

export default CameraController;
