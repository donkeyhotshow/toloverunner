import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AnimState } from './PlayerController';
import { runnerScaleY } from './runnerPose';
import { damp } from '../../utils/damp';
import { visualDelta } from '../../utils/visualTime';
import { InkOutline } from '../World/InkOutline';
import { SKIN_CONFIGS, SkinType } from '../../core/skins/SkinSystem';
import { isHidden } from '../../utils/debugHideFlags';

export interface ToonSpermProps {
  speed?: number;
  scale?: number;
  isJumping?: boolean;
  animState?: React.MutableRefObject<AnimState>;
  landSquash?: React.MutableRefObject<number>;
  takeoffStretch?: React.MutableRefObject<number>;
  lateralTilt?: React.MutableRefObject<number>;
  /** Target 0..1: turn the head toward the chase camera so the face shows for a beat. */
  glance?: React.MutableRefObject<number>;
  sliding?: React.MutableRefObject<boolean>;
  dash?: React.MutableRefObject<boolean>;
  frozen?: boolean;
  skinId?: string;
}

const TAIL_RINGS = 22;
const TAIL_SIDES = 8;
const TAIL_LENGTH = 2.55;
const HEAD_RADIUS = 0.57;
const HEAD_OUTLINE_SCALE = 1.04;
const RING_COS = Array.from({ length: TAIL_SIDES }, (_, i) => Math.cos(i * Math.PI * 2 / TAIL_SIDES));
const RING_SIN = Array.from({ length: TAIL_SIDES }, (_, i) => Math.sin(i * Math.PI * 2 / TAIL_SIDES));

function createTailGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(
    new Float32Array(TAIL_RINGS * TAIL_SIDES * 3), 3
  ).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(
    new Float32Array(TAIL_RINGS * TAIL_SIDES * 3), 3
  ).setUsage(THREE.DynamicDrawUsage));
  const indices: number[] = [];
  for (let i = 0; i < TAIL_RINGS - 1; i++) {
    for (let j = 0; j < TAIL_SIDES; j++) {
      const a = i * TAIL_SIDES + j;
      const b = i * TAIL_SIDES + (j + 1) % TAIL_SIDES;
      indices.push(a, b, a + TAIL_SIDES, b, b + TAIL_SIDES, a + TAIL_SIDES);
    }
  }
  const end = (TAIL_RINGS - 1) * TAIL_SIDES;
  for (let i = 1; i < TAIL_SIDES - 1; i++) {
    indices.push(0, i + 1, i, end, end + i, end + i + 1);
  }
  geometry.setIndex(indices);
  return geometry;
}

/**
 * Readable toon sperm: clear run wave, stretch on jump, squash on land.
 * A continuous tapered mesh stays attached even during jumps and lane changes.
 */
export const ToonSperm: React.FC<ToonSpermProps> = ({
  speed = 1,
  scale = 1,
  isJumping = false,
  animState,
  landSquash,
  takeoffStretch,
  lateralTilt,
  glance,
  sliding,
  dash,
  frozen = false,
  skinId = SkinType.DEFAULT,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Mesh>(null);
  const faceRef = useRef<THREE.Group>(null);
  const cameraInFace = useRef(new THREE.Vector3());
  const glanceYaw = useRef(0);
  const leftEye = useRef<THREE.Group>(null);
  const rightEye = useRef<THREE.Group>(null);
  const grin = useRef<THREE.Mesh>(null);
  const browL = useRef<THREE.Mesh>(null);
  const browR = useRef<THREE.Mesh>(null);
  const motion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);
  const runPhaseRef = useRef(0);
  const timeRef = useRef(0);
  const styleRef = useRef({ amplitude: 0.32, drag: 0, length: TAIL_LENGTH, lift: 0 });
  const tailCenters = useMemo(() => Array.from({ length: TAIL_RINGS }, () => new THREE.Vector3()), []);
  const tailFrame = useMemo(() => ({ tangent: new THREE.Vector3(), across: new THREE.Vector3(), up: new THREE.Vector3() }), []);
  const tailRoot = useMemo(() => new THREE.Vector3(), []);

  const headGeo = useMemo(() => new THREE.SphereGeometry(HEAD_RADIUS, 28, 20).scale(.98, 1.0, 1.05), []);
  const eyeGeo = useMemo(() => new THREE.SphereGeometry(0.116, 16, 12), []);
  const pupilGeo = useMemo(() => new THREE.SphereGeometry(0.060, 10, 10), []);
  const hlGeo = useMemo(() => new THREE.SphereGeometry(0.022, 8, 8), []);
  const tailGeo = useMemo(() => createTailGeometry(), []);

  const toonGradient = useMemo(() => {
    const texture = new THREE.DataTexture(new Uint8Array([
      104, 104, 104, 255,
      132, 132, 132, 255,
      164, 164, 164, 255,
      198, 198, 198, 255,
      226, 226, 226, 255,
      246, 246, 246, 255,
      255, 255, 255, 255,
    ]), 7, 1, THREE.RGBAFormat);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    return texture;
  }, []);
  const bodyMat = useMemo(() => new THREE.MeshToonMaterial({
    color: '#FFFFFF',
    gradientMap: toonGradient,
    emissive: '#B7D8E8',
    emissiveIntensity: 0.24,
  }), [toonGradient]);

  const stripeGeo = useMemo(() => new THREE.SphereGeometry(1, 16, 10), []);
  const membraneMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#a0cdde', toneMapped: false }), []);
  const blushMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f0a8b5', toneMapped: false }), []);
  const shineMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#faffff', toneMapped: false }), []);
  const smileGeo = useMemo(() => new THREE.TorusGeometry(0.107, 0.021, 6, 16, Math.PI * 0.72), []);
  const eyeWhiteMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), []);
  const eyeBlackMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#111111' }), []);
  const eyeHlMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), []);

  const tailMat = useMemo(() => new THREE.MeshToonMaterial({
    color: '#C9E9F1',
    gradientMap: toonGradient,
    emissive: '#497DA5',
    emissiveIntensity: 0.19,
  }), [toonGradient]);
  const skinConfig = SKIN_CONFIGS[skinId as SkinType] ?? SKIN_CONFIGS[SkinType.DEFAULT];

  useEffect(() => {
    bodyMat.color.set(skinConfig.colors.primary);
    bodyMat.emissive.set(skinConfig.colors.emissive);
    tailMat.color.set(skinConfig.colors.secondary ?? skinConfig.colors.primary);
    tailMat.emissive.set(skinConfig.colors.emissive);
  }, [bodyMat, tailMat, skinConfig]);

  React.useEffect(() => () => {
    for (const geo of [headGeo, eyeGeo, pupilGeo, hlGeo, tailGeo, smileGeo, stripeGeo]) geo.dispose();
    for (const mat of [bodyMat, tailMat, eyeWhiteMat, eyeBlackMat, eyeHlMat, shineMat, membraneMat, blushMat]) mat.dispose();
    toonGradient.dispose();
  }, [toonGradient, headGeo, eyeGeo, pupilGeo, hlGeo, tailGeo, smileGeo, stripeGeo, bodyMat, tailMat, eyeWhiteMat, eyeBlackMat, eyeHlMat, shineMat, membraneMat, blushMat]);

  useFrame(({ camera }, delta) => {
    if (frozen || document.hidden) return;
    const dt = visualDelta(delta);
    timeRef.current += dt;
    const spd = THREE.MathUtils.clamp(speed > 4 ? speed / 32 : speed, 0.4, 2.4);
    const anim = animState?.current ?? (isJumping ? 'jump' : 'run');
    const inAir = anim !== 'run';
    const isSliding = sliding?.current ?? false;
    const isDashing = dash?.current ?? false;
    const turn = motion.matches ? 0 : lateralTilt?.current ?? 0;
    runPhaseRef.current += dt * (motion.matches ? 0 : isDashing ? 12 : inAir ? 5 : 7 + spd * 1.9);
    const phase = runPhaseRef.current;
    const wobble = motion.matches ? 0 : 1;
    const headBob = wobble * Math.sin(phase * 1.1) * (isSliding ? 0.009 : inAir ? 0.012 : 0.032);
    const pitch = isSliding ? 0.09 : anim === 'jump' ? -0.24 : anim === 'fall' ? 0.22 : -0.06;
    const flash = isDashing && !motion.matches ? 1 : 0;
    if (skinConfig.effect === 'rainbow' && !motion.matches) {
      bodyMat.color.setHSL((timeRef.current * 0.16) % 1, 0.82, 0.58);
    }
    const sparklePulse = skinConfig.effect === 'sparkle' && !motion.matches ? (0.5 + 0.5 * Math.sin(timeRef.current * 5.2)) * 0.09 : 0;
    // Cap peak emissive so the head does not flatten to a white disk on bright horizon (iPhone ~00:12 jump).
    const emissiveBase = skinConfig.effect === 'glow' ? 0.40 : 0.24 + sparklePulse;
    const bodyTarget = Math.min(0.52, emissiveBase + 0.42 * flash);
    const tailTarget = Math.min(0.48, (skinConfig.effect === 'glow' ? 0.28 : 0.14) + 0.50 * flash + sparklePulse);
    bodyMat.emissiveIntensity = damp(bodyMat.emissiveIntensity, bodyTarget, 16, dt);
    tailMat.emissiveIntensity = damp(tailMat.emissiveIntensity, tailTarget, 16, dt);

    if (headRef.current) {
      headRef.current.position.y = headBob;
      headRef.current.rotation.x = damp(headRef.current.rotation.x, pitch, 10, dt);
      // Glance back: swing the head ~160° toward the chase camera so the face (eyes, grin) reads
      // for a beat after a near-miss or scare. Purely cosmetic; skipped under reduced motion.
      glanceYaw.current = damp(glanceYaw.current, motion.matches ? 0 : (glance?.current ?? 0) * 2.8, 16, dt);
      headRef.current.rotation.y = -turn * 0.28 + glanceYaw.current;
      headRef.current.rotation.z = damp(headRef.current.rotation.z, Math.sin(phase * 0.75) * .038, 18, dt);
    }

    if (bodyRef.current) {
      const squeeze = landSquash?.current ?? 0;
      const jumpPulse = takeoffStretch?.current ?? 0;
      const targetY = runnerScaleY(anim, isSliding, isDashing, squeeze) * (1 + jumpPulse * 0.11);
      const targetWidth = Math.min(1.18, 1 / Math.sqrt(targetY));
      const rate = isSliding ? 44 : squeeze > 0 ? 29 : 13;
      const pose = bodyRef.current;
      pose.scale.set(
        damp(pose.scale.x, targetWidth, rate, dt),
        damp(pose.scale.y, targetY, rate, dt),
        damp(pose.scale.z, isDashing ? 1.22 : isSliding ? 1.18 : targetWidth, rate, dt)
      );
      pose.rotation.z = damp(pose.rotation.z, -turn * (inAir ? 0.33 : 0.24), 14, dt);
      // Keep the lowest point of the actual scaled head just above the road
      // through crouches, banks and landing recovery.
      const sin = Math.sin(pose.rotation.z);
      const cos = Math.cos(pose.rotation.z);
      const radiusY = HEAD_RADIUS * HEAD_OUTLINE_SCALE * Math.hypot(pose.scale.x * sin, pose.scale.y * cos);
      pose.position.y = radiusY - headBob * pose.scale.y * cos + 0.026;
    }

    const face = faceRef.current;
    if (face) {
      // Gameplay travels down -Z while the chase camera is behind at +Z.
      // Use the animated model's local space so banks and jump pitch cannot
      // reveal eyes around the silhouette from a rear-facing camera.
      camera.getWorldPosition(cameraInFace.current);
      face.visible = face.worldToLocal(cameraInFace.current).z > HEAD_RADIUS;
      if (face.visible) {
        const blinkClock = (timeRef.current + 0.63) % 3.9;
        const blink = 1 - (motion.matches ? 0 : .84) * Math.max(0, 1 - Math.abs(blinkClock - 3.72) / 0.095);
        if (leftEye.current) leftEye.current.scale.y = blink;
        if (rightEye.current) rightEye.current.scale.y = blink;
        // A quick half-grin and eyebrow check, visible only from the front.
        const acting = motion.matches ? 0 : wobble * Math.sin(timeRef.current * 5.5);
        if (grin.current) grin.current.scale.set(1 + acting * .11, 1 + acting * .17, 1);
        if (browL.current) browL.current.position.y = .325 + .024 * acting;
        if (browR.current) browR.current.rotation.z = -.13 - .12 * acting;
      }
    }

    const style = styleRef.current;
    style.amplitude = damp(style.amplitude, motion.matches ? 0.32 : isDashing ? 0.20 : isSliding ? 0.13 : inAir ? 0.27 : 0.38, 12, dt);
    style.drag = damp(style.drag, motion.matches ? 0 : turn, 18, dt);
    style.length = damp(style.length, motion.matches ? TAIL_LENGTH : TAIL_LENGTH * (isDashing ? 1.18 : isSliding ? 0.93 : 1), 10, dt);
    style.lift = damp(style.lift, motion.matches ? 0 : isSliding ? -0.14 : anim === 'jump' ? -0.22 : anim === 'fall' ? 0.24 : 0.035, 10, dt);
    // Both head and tail are children of the same squash rig. Keep the
    // attachment in that rig's local space instead of applying its matrix
    // twice, which lifted the tail into the middle of the sphere.
    const head = headRef.current;
    tailRoot.set(0, -.432, .318);
    if (head) {
      head.updateMatrix();
      tailRoot.applyMatrix4(head.matrix);
    }
    const pose = bodyRef.current;
    const floorLocal = (.095 - (pose?.position.y ?? HEAD_RADIUS)) / (pose?.scale.y ?? 1);
    const positions = tailGeo.getAttribute('position');
    const normals = tailGeo.getAttribute('normal');
    for (let i = 0; i < TAIL_RINGS; i++) {
      const t = i / (TAIL_RINGS - 1);
      const wave = phase - t * 6.8;
      const drop = Math.sin(Math.PI * Math.min(1, t * 3.1) / 2) * (isSliding ? .025 : .09);
      tailCenters[i]!.set(
        tailRoot.x + ((.36 + Math.sin(wave) * style.amplitude * wobble) - style.drag * .60) * t + .32 * Math.sin(Math.PI * t),
        tailRoot.y + t * Math.max(floorLocal - tailRoot.y - .02 * t, -drop + (Math.cos(wave) * wobble * (isSliding ? .016 : .035) + style.lift * .25) * t),
        tailRoot.z + style.length * 1.16 * t,
      );
    }
    const { tangent, across, up } = tailFrame;
    for (let i = 0; i < TAIL_RINGS; i++) {
      const center = tailCenters[i]!;
      tangent.subVectors(tailCenters[Math.min(TAIL_RINGS - 1, i + 1)]!, tailCenters[Math.max(0, i - 1)]!).normalize();
      across.set(tangent.z, 0, -tangent.x).normalize();
      up.crossVectors(tangent, across);
      const radius = 0.125 * (1 - i / (TAIL_RINGS - 1)) ** 1.38 + 0.010;
      for (let j = 0; j < TAIL_SIDES; j++) {
        const u = RING_COS[j]! * radius;
        const v = RING_SIN[j]! * radius;
        const nx = RING_COS[j]!;
        const ny = RING_SIN[j]!;
        normals.setXYZ(i * TAIL_SIDES + j, across.x * nx + up.x * ny,
          across.y * nx + up.y * ny, across.z * nx + up.z * ny);
        positions.setXYZ(i * TAIL_SIDES + j, center.x + across.x * u + up.x * v,
          center.y + across.y * u + up.y * v, center.z + across.z * u + up.z * v);
      }
    }
    positions.needsUpdate = true;
    normals.needsUpdate = true;
  });

  return (
    <group ref={groupRef} scale={scale * 0.82} frustumCulled={false} renderOrder={10}>

      <group ref={bodyRef} position={[0, HEAD_RADIUS * HEAD_OUTLINE_SCALE + 0.026, 0]}>
        <mesh ref={headRef} name="RunnerHead" geometry={headGeo} material={bodyMat} position={[0, 0, -0.015]} renderOrder={11} frustumCulled={false}>
          {!isHidden('ink') && <InkOutline name="RunnerHeadInk" pixels={1.25} inkColor="#21172A" />}
          {/* Rounded rear markings read from the chase camera without exposing eyes. */}
          <group name="RunnerRearMarkings">
            <mesh geometry={stripeGeo} material={membraneMat} position={[.236,-.23,.484]}
              scale={[.19,.029,.028]} rotation={[.13, .18, .49]} />
            <mesh geometry={stripeGeo} material={membraneMat} position={[.338,-.31,.369]}
              scale={[.041,.020,.017]} rotation-z={.58} />
            <mesh geometry={stripeGeo} material={shineMat} position={[-.318,.123,.515]}
              scale={[.041,.027,.019]} rotation-z={-.53} />
            <mesh geometry={stripeGeo} material={shineMat} position={[-.16, .20, .584]}
                rotation={[-.31, -.30, -.37]} scale={[.079, .133, .061]} />
          </group>

          <group name="RunnerFaceForward" ref={faceRef} rotation={[0, Math.PI, 0]} visible={false}>
            <group ref={leftEye} position={[-0.213, 0.18, 0.492]}>
              <mesh geometry={eyeGeo} material={eyeWhiteMat} frustumCulled={false}>
                <mesh geometry={pupilGeo} material={eyeBlackMat} position={[0.014, -0.014, 0.1]} frustumCulled={false} />
                <mesh geometry={hlGeo} material={eyeHlMat} position={[-0.008, 0.008, 0.148]} frustumCulled={false} />
              </mesh>
            </group>

            <group ref={rightEye} position={[0.213, 0.18, 0.492]}>
              <mesh geometry={eyeGeo} material={eyeWhiteMat} frustumCulled={false}>
                <mesh geometry={pupilGeo} material={eyeBlackMat} position={[-0.014, -0.014, 0.1]} frustumCulled={false} />
                <mesh geometry={hlGeo} material={eyeHlMat} position={[-0.034, 0.008, 0.148]} frustumCulled={false} />
              </mesh>
            </group>
            <mesh ref={browL} geometry={stripeGeo} material={eyeBlackMat} position={[-.19,.325,.475]} scale={[.078,.024,.024]} rotation-z={.22} />
            <mesh ref={browR} geometry={stripeGeo} material={eyeBlackMat} position={[.19,.31,.487]} scale={[.072,.023,.025]} rotation-z={-.13} />
            <mesh geometry={stripeGeo} material={blushMat} position={[-.31,.038,.542]}
              scale={[.059,.025,.017]} rotation-z={.13} />
            <mesh geometry={stripeGeo} material={blushMat} position={[.30,.048,.547]}
              scale={[.053,.022,.017]} rotation-z={-.18} />
            <mesh ref={grin} name="RunnerSmile" geometry={smileGeo} material={eyeBlackMat} position={[0, .032, .598]} rotation-z={Math.PI * 1.14} />
          </group>
        </mesh>
        <mesh name="RunnerTail" geometry={tailGeo} material={tailMat} frustumCulled={false}>
          {!isHidden('ink') && <InkOutline name="RunnerTailInk" pixels={1.15} inkColor="#21172A" />}
        </mesh>
      </group>
    </group>
  );
};

export default ToonSperm;
