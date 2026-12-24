/**
 * CameraController
 * Follows interpolated movement, leaving room to read upcoming lanes.
 * Subscribes to game events via eventBus only (no window events).
 * FOV dynamically reacts to gameplay speed for sense of velocity.
 * MVP: slight Y follow on jump so air time is readable.
 */

import React, { useRef, useEffect } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useThree } from '@react-three/fiber';
import { Vector3, PerspectiveCamera, Quaternion } from 'three';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { getPhysicsStabilizer } from '../../core/physics/PhysicsStabilizer';
import { useCameraShake } from '../../store/cameraShakeStore';
import { eventBus } from '../../utils/eventBus';
import { GAMEPLAY_CONFIG, RUN_SPEED_BASE } from '../../constants';
import { damp } from '../../utils/damp';
import { RUNNER_CHASE } from '../player/runnerOpening';
import { chaseFraming } from './chaseFraming';
import { visualDelta } from '../../utils/visualTime';
import { adaptiveCameraFov, clampCameraFov, clampLaneRoll, composeCameraRoll, speedAdjustedCameraFov, CAMERA_LENS_LIMITS } from './cameraLensRig';

const CAMERA_CONFIG = {

  BASE_DISTANCE: RUNNER_CHASE.z,
  BOOST_DISTANCE: 9.5,
  DASH_DISTANCE: 11,

  HEIGHT_OFFSET: RUNNER_CHASE.y,
  BOOST_HEIGHT_OFFSET: 2.9,

  BASE_FOV: RUNNER_CHASE.fov,
  MAX_FOV: 65,
  DASH_FOV_KICK: 4,
  BOOST_FOV_KICK: 3.2,

  FOV_LERP: 2.8,
  MAX_SHAKE: 0.08,

};

const CameraController: React.FC = () => {
  const { camera, size } = useThree();
  const reduceMotion = useReducedMotion();
  const dutchTilt = useRef(0);
  const targetDutchTilt = useRef(0);
  const dutchResetTimerA = useRef(0);
  const dutchResetTimerB = useRef(0);
  const playerPosRef = useRef(new Vector3());
  const currentPos = useRef(new Vector3());
  const startupStartPosition = useRef(new Vector3());
  const startupStartQuaternion = useRef(new Quaternion());
  const startupTargetQuaternion = useRef(new Quaternion());
  const startupTransitionElapsed = useRef(0);
  const startupTransitionActive = useRef(false);
  const cameraInitialized = useRef(false);
  const targetPos = useRef(new Vector3());
  const shakeDirection = useRef(new Vector3());
  const lookAtTarget = useRef(new Vector3());

  const aimOffset = useRef(new Vector3());
  const previousPlayerX = useRef(Number.NaN);
  const laneRoll = useRef(0);
  const damagePulse = useRef(0);
  useEffect(() => useStore.subscribe((next, prev) => {
    if (next.status !== prev.status && next.status === GameStatus.COUNTDOWN) {
      cameraInitialized.current = false;
      startupTransitionActive.current = false;
      startupTransitionElapsed.current = 0;
      aimOffset.current.set(0, 0, 0);
      dutchTilt.current = targetDutchTilt.current = 0;
      dutchResetTimerA.current = dutchResetTimerB.current = 0;
      shakeDirection.current.set(0, 0, 0);
      previousPlayerX.current = Number.NaN;
      laneRoll.current = 0;
      damagePulse.current = 0;
    }
  }), []);

  useEffect(() => {
    const unsubShake = eventBus.on('system:screen-shake', ({ intensity, duration }) => {
      useCameraShake.getState().shake(intensity, duration);
    });
    const unsubHit = eventBus.on('player:hit', () => {
      damagePulse.current = 1;
      useCameraShake.getState().shake(0.24, 0.07);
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
    const updateCamera = (rawDelta: number) => {
      if (document.hidden) return;
      const delta = visualDelta(rawDelta);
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
      const framing = chaseFraming(playerPos.x, playerPos.y, localPlayerState.isSliding, Boolean(reduceMotion));
      const previousX = previousPlayerX.current;
      const laneDelta = Number.isFinite(previousX) ? playerPos.x - previousX : 0;
      previousPlayerX.current = playerPos.x;
      const laneRollTarget = reduceMotion ? 0 : clampLaneRoll(-laneDelta * 0.055);
      laneRoll.current = damp(laneRoll.current, laneRollTarget, 13, delta);
      damagePulse.current = damp(damagePulse.current, 0, 9, delta);

      const gameState = useStore.getState();
      const targetDistance = reduceMotion ? CAMERA_CONFIG.BASE_DISTANCE : gameState.isDashing
        ? CAMERA_CONFIG.DASH_DISTANCE
        : gameState.speedBoostActive
          ? CAMERA_CONFIG.BOOST_DISTANCE
          : CAMERA_CONFIG.BASE_DISTANCE;
      const targetHeightOffset = !reduceMotion && gameState.speedBoostActive
        ? CAMERA_CONFIG.BOOST_HEIGHT_OFFSET
        : CAMERA_CONFIG.HEIGHT_OFFSET;

      const viewportAspect = Math.min(3, Math.max(0.25, size.width / Math.max(1, size.height)));
      const baseFov = adaptiveCameraFov(CAMERA_CONFIG.BASE_FOV, viewportAspect);
      let targetFOV: number;
      if (reduceMotion) {
        targetFOV = baseFov;
      } else if (gameState.isDashing) {
        targetFOV = baseFov + CAMERA_CONFIG.DASH_FOV_KICK;
      } else if (gameState.speedBoostActive) {
        targetFOV = baseFov + CAMERA_CONFIG.BOOST_FOV_KICK;
      } else {
        const speedRange = Math.max(1, GAMEPLAY_CONFIG.MAX_SPEED - RUN_SPEED_BASE);
        const speedT = Math.min(1, Math.max(0, (gameState.speed - RUN_SPEED_BASE) / speedRange));
        targetFOV = speedAdjustedCameraFov(baseFov, CAMERA_CONFIG.MAX_FOV, speedT);
      }
      if (!reduceMotion) targetFOV += damagePulse.current * CAMERA_LENS_LIMITS.damageFovKick;
      targetFOV = clampCameraFov(targetFOV);

      targetPos.current.set(framing.cameraX, targetHeightOffset + framing.cameraLift, targetDistance);

      // Start in the chase position, not inside the character at the origin.
      if (!cameraInitialized.current) {
        // Preserve the portrait opening pose, then orbit into chase framing over 0.5 s.
        startupStartPosition.current.copy(camera.position);
        startupStartQuaternion.current.copy(camera.quaternion);
        currentPos.current.copy(camera.position);
        startupTransitionElapsed.current = 0;
        startupTransitionActive.current = !reduceMotion;
        cameraInitialized.current = true;
      }
      if (startupTransitionActive.current) {
        startupTransitionElapsed.current = Math.min(0.5, startupTransitionElapsed.current + delta);
        const t = startupTransitionElapsed.current / 0.5;
        const eased = t * t * (3 - 2 * t);
        currentPos.current.lerpVectors(startupStartPosition.current, targetPos.current, eased);
        if (t >= 1) startupTransitionActive.current = false;
      } else {
        const current = currentPos.current;
        current.x = damp(current.x, targetPos.current.x, 11, delta);
        current.y = damp(current.y, targetPos.current.y, 8, delta);
        current.z = damp(current.z, targetPos.current.z, 5.5, delta);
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
        const aspectChanged = Math.abs(perspectiveCamera.aspect - viewportAspect) > 0.0001;
        const nextFov = damp(perspectiveCamera.fov, targetFOV, CAMERA_CONFIG.FOV_LERP, delta);
        const fovChanged = Math.abs(perspectiveCamera.fov - nextFov) > 0.001;
        if (aspectChanged) perspectiveCamera.aspect = viewportAspect;
        if (fovChanged) perspectiveCamera.fov = nextFov;
        // One projection rebuild per actual lens/aspect change; zero-delta frames stay inert.
        if (aspectChanged || fovChanged) perspectiveCamera.updateProjectionMatrix();
      }

      // Follow the player's direction with an independently damped aim.
      aimOffset.current.x = damp(aimOffset.current.x, framing.aimX, 10, delta);
      aimOffset.current.y = damp(aimOffset.current.y, framing.aimLift, 9, delta);
      lookAtTarget.current.set(
        aimOffset.current.x,
        RUNNER_CHASE.targetY + aimOffset.current.y,
        currentPos.current.z - RUNNER_CHASE.aimDepth
      );
      camera.lookAt(lookAtTarget.current);
      if (startupTransitionActive.current) {
        startupTargetQuaternion.current.copy(camera.quaternion);
        const t = startupTransitionElapsed.current / 0.5;
        const eased = t * t * (3 - 2 * t);
        camera.quaternion.copy(startupStartQuaternion.current).slerp(startupTargetQuaternion.current, eased);
      }
      if (!reduceMotion) camera.rotation.z += composeCameraRoll(dutchTilt.current, laneRoll.current);
    };

    registerGameLoopCallback('lateUpdate', updateCamera);
    return () => unregisterGameLoopCallback('lateUpdate', updateCamera);
  }, [camera, reduceMotion, size.width, size.height]);

  return null;
};

export default CameraController;
