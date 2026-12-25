/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * PlayerController follows the interpolated physics position. The model
 * handles its own pose and floor clearance without changing collision state.
 */

import React, { Suspense, useCallback, useEffect } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { ToonSperm } from './ToonSperm';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { getPhysicsStabilizer } from '../../core/physics/PhysicsStabilizer';
import { damp } from '../../utils/damp';
import { getRunnerPhase, shadowOpacity, type RunnerPhase } from './runnerPose';
import { eventBus } from '../../utils/eventBus';
import { advanceRunnerAnimationState, createRunnerAnimationState, triggerRunnerBeat, writeRunnerComicPose } from './runnerAnimationState';
import { ROAD_SURFACE_Y } from '../World/trackLayout';
import { runnerOpeningPose } from './runnerOpening';
import { visualDelta } from '../../utils/visualTime';
import { powerupAuraOpacity } from '../World/powerupAura';
import { InkOutline } from '../World/InkOutline';
import { shouldRefreshRunnerMaterials } from '../../core/visual/runnerMaterialRefresh';

interface PlayerControllerProps {
  visible?: boolean;
  speed?: number;
}

const SHADOW_SHADER = {
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `varying vec2 vUv; uniform float uOpacity; void main() {
    float alpha = 1.0 - smoothstep(0.13, 0.49, length(vUv - 0.5));
    gl_FragColor = vec4(0.021, 0.009, 0.024, alpha * uOpacity);
  }`,
};

function applyRunnerMaterialFlash(
  material: THREE.Material,
  invincible: boolean,
  flashPhase: boolean,
): void {
  const data = material.userData as {
    runnerBaseOpacity?: number;
    runnerBaseTransparent?: boolean;
    runnerBaseDepthWrite?: boolean;
    runnerFlashApplied?: boolean;
  };
  if (invincible) {
    if (data.runnerBaseOpacity === undefined) data.runnerBaseOpacity = material.opacity;
    if (data.runnerBaseTransparent === undefined) data.runnerBaseTransparent = material.transparent;
    if (data.runnerBaseDepthWrite === undefined) data.runnerBaseDepthWrite = material.depthWrite;
    if (!data.runnerFlashApplied) {
      material.transparent = true;
      material.depthWrite = false;
      data.runnerFlashApplied = true;
      material.needsUpdate = true;
    }
    material.opacity = flashPhase ? 0.32 : 0.88;
  } else if (data.runnerFlashApplied) {
    material.opacity = data.runnerBaseOpacity ?? 1;
    material.transparent = data.runnerBaseTransparent ?? false;
    material.depthWrite = data.runnerBaseDepthWrite ?? true;
    data.runnerFlashApplied = false;
    material.needsUpdate = true;
  }
}

function updatePowerupAuraMaterial(
  material: THREE.Material,
  remaining: number,
  gameClock: number,
  reducedMotion: boolean,
): void {
  const data = material.userData as { powerupBaseOpacity?: number };
  const baseOpacity = typeof data.powerupBaseOpacity === 'number' ? data.powerupBaseOpacity : material.opacity;
  data.powerupBaseOpacity = baseOpacity;
  material.opacity = reducedMotion ? baseOpacity : powerupAuraOpacity(baseOpacity, remaining, gameClock);
}

/** Animation state derived from physics velocity + grounded flag. */
export type AnimState = RunnerPhase;

export const PlayerController: React.FC<PlayerControllerProps> = ({
  visible = true,
  speed = 1.0,
}) => {
  const reduceMotion = useReducedMotion();
  const costumeRef = useRef<THREE.Group>(null);
  const materialFlashKeyRef = useRef('');
  const runnerMaterialsReadyRef = useRef(false);
  const headingRef = useRef<THREE.Group>(null);
  const openingElapsed = useRef(0);
  const beatState = useRef(createRunnerAnimationState());
  const beatPose = useRef({ lift: 0, z: 0, pitch: 0, roll: 0, xScale: 1, yScale: 1 });
  const groupRef = useRef<THREE.Group>(null);
  const animStateRef = useRef<AnimState>('run');
  const landSquashRef = useRef(0);
  const takeoffStretchRef = useRef(0);
  const powerupAuraRef = useRef<THREE.Group>(null);
  const lateralTiltRef = useRef(0);
  /** 1 while the runner glances back at the camera (near-miss / fear beats); cosmetic only. */
  const glanceRef = useRef(0);
  const slidingRef = useRef(false);
  const dashRef = useRef(false);
  const shadowRef = useRef<THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>>(null);
  const shadowUniforms = useRef({ uOpacity: { value: 0.81 } });
  const materialFlashState = useRef({ invincible: false, flashPhase: false });
  const applyMaterialFlashToNode = useCallback((node: THREE.Object3D) => {
    if (!(node instanceof THREE.Mesh)) return;
    const materials = node.material;
    if (Array.isArray(materials)) {
      for (let index = 0; index < materials.length; index++) {
        applyRunnerMaterialFlash(materials[index]!, materialFlashState.current.invincible, materialFlashState.current.flashPhase);
      }
    } else {
      applyRunnerMaterialFlash(materials, materialFlashState.current.invincible, materialFlashState.current.flashPhase);
    }
  }, []);
  const lastGrounded = useRef(true);
  const frozen = useStore(s => s.status !== GameStatus.PLAYING && s.status !== GameStatus.COUNTDOWN);
  const currentSkin = useStore(s => s.currentSkin);
  const counting = useStore(s => s.status === GameStatus.COUNTDOWN);
  const cinematic = useStore(s => s.status === GameStatus.FINISHING);

  useEffect(() => {
    if (reduceMotion) return;
    const currentBeatState = beatState.current;
    const offHit = eventBus.on('player:hit', ({ lives }) => {
      triggerRunnerBeat(currentBeatState, lives === 0 ? 'wipeout' : 'hit');
    });
    const offFear = eventBus.on('player:fear', () => triggerRunnerBeat(currentBeatState, 'fear'));
    const offGraze = eventBus.on('player:graze', () => triggerRunnerBeat(currentBeatState, 'nearMiss'));
    const offStatus = useStore.subscribe((state, previous) => {
      if (state.status === GameStatus.FINISHING || (previous.status === GameStatus.GAME_OVER && state.status === GameStatus.PLAYING)) {
        beatState.current.beat = null;
        beatState.current.elapsed = 0;
      }
    });
    return () => { offHit(); offFear(); offGraze(); offStatus(); currentBeatState.beat = null; currentBeatState.elapsed = 0; };
  }, [reduceMotion]);

  useFrame(({ camera }, rawDelta) => {
    const state = useStore.getState();
    const delta = visualDelta(rawDelta);
    const { status } = state;
    const invincible = !reduceMotion && state.isInvincible && state.invincibilityTimer > 0;
    const flashPhase = Math.floor(state.gameClock * 14) % 2 === 0;
    materialFlashState.current.invincible = invincible;
    materialFlashState.current.flashPhase = flashPhase;
    const nextMaterialFlashKey = invincible ? `1:${flashPhase ? 1 : 0}` : '0';
    if (costumeRef.current && shouldRefreshRunnerMaterials(
      materialFlashKeyRef.current,
      nextMaterialFlashKey,
      runnerMaterialsReadyRef.current,
    )) {
      let hasRunnerHead = false;
      let hasRunnerTail = false;
      costumeRef.current.traverse(node => {
        applyMaterialFlashToNode(node);
        if (node.name === 'RunnerHead') hasRunnerHead = true;
        if (node.name === 'RunnerTail') hasRunnerTail = true;
      });
      // ToonSperm is Suspense-mounted. Do not mark the cache ready until both
      // primary meshes exist; this also handles a delayed asset mount safely.
      if (hasRunnerHead && hasRunnerTail) {
        runnerMaterialsReadyRef.current = true;
        materialFlashKeyRef.current = nextMaterialFlashKey;
      }
    }
    const shieldRemaining = state.shieldActive ? state.shieldTimer : 0;
    const magnetRemaining = state.magnetActive ? state.magnetTimer : 0;
    const nitroRemaining = state.speedBoostActive ? state.speedBoostTimer : 0;
    if (powerupAuraRef.current && status !== GameStatus.PAUSED) {
      powerupAuraRef.current.visible = shieldRemaining > 0 || magnetRemaining > 0 || nitroRemaining > 0;
      const children = powerupAuraRef.current.children;
      for (let index = 0; index < children.length; index++) {
        const child = children[index];
        if (!(child instanceof THREE.Mesh)) continue;
        const type = child.userData.powerupType as 'shield' | 'magnet' | 'nitro' | undefined;
        if (!type) continue;
        const remaining = type === 'shield' ? shieldRemaining : type === 'magnet' ? magnetRemaining : nitroRemaining;
        child.visible = remaining > 0;
        const materials = child.material;
        if (Array.isArray(materials)) {
          for (let materialIndex = 0; materialIndex < materials.length; materialIndex++) {
            updatePowerupAuraMaterial(materials[materialIndex]!, remaining, state.gameClock, Boolean(reduceMotion));
          }
        } else {
          updatePowerupAuraMaterial(materials, remaining, state.gameClock, Boolean(reduceMotion));
        }
        // Keep power-up rings in a stable, face-readable plane. Rotation around
        // the local Y axis made the torus periodically turn edge-on like a blade.
        // The aura still breathes through opacity; orientation remains fixed.
      }
    }
    if (status === GameStatus.COUNTDOWN) {
      // Keep physics and the opening animation separate. Paused/hidden tabs do not eat the face reveal.
      groupRef.current?.position.set(0, 0, 0);
      if (!headingRef.current || document.hidden) return;
      const pose = runnerOpeningPose(openingElapsed.current, Boolean(reduceMotion));
      headingRef.current.rotation.y = pose.yaw;
      costumeRef.current?.scale.set(1 + .06 * pose.brace, 1 - .075 * pose.brace, 1);
      camera.position.set(pose.cameraX, pose.cameraY, pose.cameraZ);
      camera.lookAt(0, pose.targetY, pose.targetZ);
      if (camera instanceof THREE.PerspectiveCamera && camera.fov !== pose.fov) {
        camera.fov = pose.fov;
        camera.updateProjectionMatrix();
      }
      if (pose.ready) state.startGameplay();
      else openingElapsed.current += delta;
      return;
    }
    openingElapsed.current = 0;
    if (status === GameStatus.FINISHING || status === GameStatus.VICTORY) {
      slidingRef.current = dashRef.current = false;
      landSquashRef.current = 0;
      animStateRef.current = 'run';
      return;
    }
    if (status !== GameStatus.PAUSED && costumeRef.current) {
      const model = costumeRef.current;
      advanceRunnerAnimationState(beatState.current, delta);
      const activeBeat = beatState.current.beat;
      glanceRef.current = activeBeat === 'nearMiss' || activeBeat === 'fear' ? 1 : 0;
      if (beatState.current.beat && !reduceMotion) {
        writeRunnerComicPose(beatState.current, beatPose.current);
        const pose = beatPose.current;
        model.position.set(0, pose.lift, pose.z);
        model.rotation.set(pose.pitch, 0, pose.roll);
        model.scale.set(pose.xScale, pose.yScale, 1);
      } else if (model.position.y !== 0 || model.position.z !== 0 || model.scale.x !== 1 || model.rotation.z !== 0) {
        model.position.set(0, 0, 0);
        model.rotation.set(0, 0, 0);
        model.scale.set(1, 1, 1);
      }
    }
    if (frozen || !groupRef.current) return;
    const interpolated = getPhysicsStabilizer().getInterpolatedState();
    const storeState = state.localPlayerState;
    dashRef.current = state.isDashing;

    const physX = interpolated ? interpolated.position.x : storeState.position[0];
    const physY = interpolated ? interpolated.position.y : storeState.position[1];
    const velY  = interpolated ? interpolated.velocity.y  : 0;
    const velX = interpolated?.velocity.x ?? storeState.velocity[0];
    slidingRef.current = storeState.isSliding;
    const onGround = interpolated ? interpolated.isGrounded : !storeState.isJumping;

    if (onGround && !lastGrounded.current) landSquashRef.current = 1;
    if (!onGround && lastGrounded.current) takeoffStretchRef.current = 1;
    lastGrounded.current = onGround;
    if (takeoffStretchRef.current > 0) takeoffStretchRef.current = Math.max(0, takeoffStretchRef.current - delta * 8.5);
    animStateRef.current = getRunnerPhase(onGround, velY, animStateRef.current);

    if (landSquashRef.current > 0) {
      landSquashRef.current = Math.max(0, landSquashRef.current - delta * 6.5);
    }

    const targetTilt = THREE.MathUtils.clamp(velX / 12.0, -1, 1);
    lateralTiltRef.current = damp(lateralTiltRef.current, targetTilt, 10, delta);

    groupRef.current.position.set(physX, physY, 0);
    const shadow = shadowRef.current;
    if (shadow) {
      shadow.position.y = ROAD_SURFACE_Y + 0.02 - physY;
      shadowUniforms.current.uOpacity.value = shadowOpacity(physY);
      const size = 1 + Math.min(0.40, physY * 0.08);
      shadow.scale.set(size, size, 1);
    }

  });

  if (!visible) return null;

  return (
    <group ref={groupRef} name="PlayerController" frustumCulled={false}>
      <mesh name="RunnerContactShadow" ref={shadowRef} position={[0, ROAD_SURFACE_Y + 0.009, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
        <planeGeometry args={[1.52, 1.9]} />
        <shaderMaterial {...SHADOW_SHADER} uniforms={shadowUniforms.current} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
      <group ref={costumeRef} name="RunnerComicPose">
      {/* Centered on the body (head centre), not on the feet, so rings/arcs hug the runner.
          Magnet rings use rotation order YXZ so the per-frame spin turns them around the world
          vertical with a fixed tilt; with XYZ the spin tipped the ring edge-on (a vertical bar). */}
      <group ref={powerupAuraRef} name="RunnerPowerupAuras" position={[0, 0.62, 0]} visible={false}>
        {/* Radius 0.66 lifted 0.1: bottom sits ~0.04 above the road so the dome never sinks into the floor. */}
        <mesh userData={{ powerupType: 'shield' }} position={[0, 0.1, 0]}>
          <sphereGeometry args={[0.66, 24, 18]} />
          <meshBasicMaterial color="#67dcff" transparent opacity={0.24} wireframe depthWrite={false} />
          <InkOutline name="RunnerShieldAuraInk" pixels={2.3} />
        </mesh>
        <mesh userData={{ powerupType: 'magnet' }} rotation={[Math.PI / 2, 0, 0]} rotation-order="YXZ">
          <torusGeometry args={[0.78, 0.035, 8, 36]} />
          <meshBasicMaterial color="#d27aff" transparent opacity={0.78} depthWrite={false} />
          <InkOutline name="RunnerMagnetAuraInk" pixels={2.3} />
        </mesh>
        <mesh userData={{ powerupType: 'magnet' }} rotation={[0.45, 0, Math.PI / 2]} rotation-order="YXZ">
          <torusGeometry args={[0.9, 0.025, 8, 36]} />
          <meshBasicMaterial color="#f2b2ff" transparent opacity={0.62} depthWrite={false} />
          <InkOutline name="RunnerMagnetAuraSecondaryInk" pixels={2.3} />
        </mesh>
        {/* Two bracket arcs on either side of the body instead of a full ring. */}
        <mesh userData={{ powerupType: 'nitro' }} rotation={[0, 0, -0.62]}>
          <torusGeometry args={[0.88, 0.045, 8, 24, 1.24]} />
          <meshBasicMaterial color="#ffb52e" transparent opacity={0.84} depthWrite={false} />
          <InkOutline name="RunnerNitroAuraInk" pixels={2.3} />
        </mesh>
        <mesh userData={{ powerupType: 'nitro' }} rotation={[0, 0, Math.PI - 0.62]}>
          <torusGeometry args={[0.88, 0.045, 8, 24, 1.24]} />
          <meshBasicMaterial color="#ffb52e" transparent opacity={0.84} depthWrite={false} />
          <InkOutline name="RunnerNitroAuraInk2" pixels={2.3} />
        </mesh>
      </group>

        <group ref={headingRef} name="RunnerHeading" rotation-y={counting ? Math.PI : 0}>
      {/* Keep the opening controller mounted while the character's async assets load. */}
      <Suspense fallback={null}>
        <ToonSperm
          speed={speed}
          skinId={currentSkin}
          scale={1}
          sliding={slidingRef}
          dash={dashRef}
          frozen={frozen && !cinematic}
          animState={animStateRef}
          landSquash={landSquashRef}
          takeoffStretch={takeoffStretchRef}
          lateralTilt={lateralTiltRef}
          glance={glanceRef}
        />
      </Suspense>
        </group>
      </group>
    </group>
  );
};

PlayerController.displayName = 'PlayerController';
