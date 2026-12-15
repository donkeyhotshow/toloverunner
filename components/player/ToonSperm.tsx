import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AnimState } from './PlayerController';

export interface ToonSpermProps {
  speed?: number;
  scale?: number;
  isJumping?: boolean;
  animState?: React.MutableRefObject<AnimState>;
  landSquash?: React.MutableRefObject<number>;
  lateralTilt?: React.MutableRefObject<number>;
  sliding?: React.MutableRefObject<boolean>;
  frozen?: boolean;
}

const TAIL_RINGS = 22;
const TAIL_SIDES = 8;
const TAIL_LENGTH = 3.25;

function createTailGeometry() {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(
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
  lateralTilt,
  sliding,
  frozen = false,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Mesh>(null);
  const runPhaseRef = useRef(0);

  const headGeo = useMemo(() => new THREE.SphereGeometry(0.52, 32, 32), []);
  const headOutlineGeo = useMemo(() => new THREE.SphereGeometry(0.52, 32, 32), []);
  const eyeGeo = useMemo(() => new THREE.SphereGeometry(0.09, 16, 16), []);
  const pupilGeo = useMemo(() => new THREE.SphereGeometry(0.048, 10, 10), []);
  const hlGeo = useMemo(() => new THREE.SphereGeometry(0.022, 8, 8), []);
  const outerGlowGeo = useMemo(() => new THREE.SphereGeometry(0.62, 24, 24), []);
  const tailGeo = useMemo(() => createTailGeometry(), []);

  const bodyMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#F7FBFF',
        roughness: 0.34,
        metalness: 0,
        emissive: '#5D78A8',
        emissiveIntensity: 0.22,
      }),
    []
  );

  const outlineMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#24304A',
        side: THREE.BackSide,
      }),
    []
  );

  const eyeWhiteMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), []);
  const eyeBlackMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#111111' }), []);
  const eyeHlMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), []);

  const outerGlowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#AEE3FF',
        transparent: true,
        opacity: 0.1,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    []
  );
  const tailMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#D8F1FF',
        roughness: 0.28,
        metalness: 0,
        emissive: '#5274A8',
        emissiveIntensity: 0.16,
      }),
    []
  );

  useFrame((_, delta) => {
    if (frozen) return;
    const dt = Math.min(delta, 1 / 20);
    // Gameplay speed is in world units/sec, not an animation multiplier.
    const spd = THREE.MathUtils.clamp(speed > 4 ? speed / 32 : speed, 0.4, 2.4);
    const anim = animState?.current ?? (isJumping ? 'jump' : 'run');
    const inAir = anim === 'jump' || anim === 'fall';

    const runFreq = inAir ? 2.2 : 5.2 + spd * 0.35;
    runPhaseRef.current += dt * runFreq;
    const phase = runPhaseRef.current;

    const lx = lateralTilt?.current ?? 0;
    const isSliding = sliding?.current ?? false;
    const bobAmp = isSliding ? 0 : inAir ? 0.015 : 0.055;
    const headBob = Math.sin(phase * 1.15) * bobAmp;

    if (headRef.current) {
      headRef.current.position.y = headBob;
      const pitch =
        anim === 'jump' ? -0.18 : anim === 'fall' ? 0.12 : Math.sin(phase * 0.9) * 0.06;
      headRef.current.rotation.x = THREE.MathUtils.lerp(
        headRef.current.rotation.x,
        pitch,
        1 - Math.exp(-10 * dt)
      );
      headRef.current.rotation.z = Math.sin(phase * 0.85) * 0.07;
    }

    if (bodyRef.current) {
      const squeeze = landSquash?.current ?? 0;
      let targetScaleY = 1.0;
      let targetScaleXZ = 1.0;

      if (isSliding) {
        targetScaleY = 0.58;
        targetScaleXZ = 1.15;
      } else if (anim === 'jump') {
        targetScaleY = 1.38;
        targetScaleXZ = 0.72;
      } else if (anim === 'fall') {
        targetScaleY = 0.88;
        targetScaleXZ = 1.12;
      } else if (squeeze > 0) {
        targetScaleY = 1.0 - squeeze * 0.48;
        targetScaleXZ = 1.0 + squeeze * 0.55;
      } else {
        const stride = Math.sin(phase * 2) * 0.04;
        targetScaleY = 1.0 + stride;
        targetScaleXZ = 1.0 - stride * 0.6;
      }

      const lerpF = 1 - Math.exp(-(isSliding || squeeze > 0 ? 22 : 12) * dt);
      bodyRef.current.scale.y += (targetScaleY - bodyRef.current.scale.y) * lerpF;
      bodyRef.current.scale.x += (targetScaleXZ - bodyRef.current.scale.x) * lerpF;
      bodyRef.current.scale.z += (targetScaleXZ - bodyRef.current.scale.z) * lerpF;

      const tilt = lx * 0.16;
      bodyRef.current.rotation.z = THREE.MathUtils.lerp(
        bodyRef.current.rotation.z,
        -tilt,
        1 - Math.exp(-12 * dt)
      );
    }

    const positions = tailGeo.getAttribute('position');
    const amplitude = isSliding ? 0.16 : inAir ? 0.20 : 0.30;
    for (let i = 0; i < TAIL_RINGS; i++) {
      const t = i / (TAIL_RINGS - 1);
      const x = (Math.sin(phase - t * 7) * amplitude - lx * 0.75) * t;
      const y = headBob + Math.cos(phase - t * 6) * (isSliding ? 0.025 : 0.10) * t;
      // The first ring is inside the head. Curvature and taper grow smoothly.
      const z = 0.20 + TAIL_LENGTH * t;
      const radius = 0.155 * (1 - t) ** 1.4 + 0.011;
      for (let j = 0; j < TAIL_SIDES; j++) {
        const theta = j * Math.PI * 2 / TAIL_SIDES;
        positions.setXYZ(i * TAIL_SIDES + j, x + Math.cos(theta) * radius, y + Math.sin(theta) * radius, z);
      }
    }
    positions.needsUpdate = true;
    tailGeo.computeVertexNormals();
  });

  return (
    <group ref={groupRef} scale={scale * 0.82} frustumCulled={false} renderOrder={10}>
      <mesh geometry={outerGlowGeo} material={outerGlowMat} position={[0, 0.1, 0]} renderOrder={0} frustumCulled={false} />

      <group ref={bodyRef} position={[0, 0, 0]}>
        <mesh ref={headRef} geometry={headGeo} material={bodyMat} position={[0, 0.1, -0.05]} renderOrder={11} frustumCulled={false}>
          <mesh geometry={headOutlineGeo} material={outlineMat} scale={[1.08, 1.08, 1.08]} frustumCulled={false} />

          <group position={[-0.19, 0.14, 0.46]}>
            <mesh geometry={eyeGeo} material={eyeWhiteMat} frustumCulled={false}>
              <mesh geometry={pupilGeo} material={eyeBlackMat} position={[0.01, -0.01, 0.04]} frustumCulled={false} />
              <mesh geometry={hlGeo} material={eyeHlMat} position={[-0.02, 0.03, 0.07]} frustumCulled={false} />
            </mesh>
          </group>

          <group position={[0.2, 0.15, 0.46]}>
            <mesh geometry={eyeGeo} material={eyeWhiteMat} frustumCulled={false}>
              <mesh geometry={pupilGeo} material={eyeBlackMat} position={[0.01, -0.015, 0.06]} frustumCulled={false} />
              <mesh geometry={hlGeo} material={eyeHlMat} position={[-0.025, 0.035, 0.08]} frustumCulled={false} />
            </mesh>
          </group>
        </mesh>
        <mesh name="RunnerTail" geometry={tailGeo} material={tailMat} frustumCulled={false} />
      </group>
    </group>
  );
};

export default ToonSperm;
