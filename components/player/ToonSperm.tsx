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
}

const TAIL_COUNT = 20;
const SEG_SPACING = 0.175;
const HIST_SIZE = 160;

/**
 * Readable toon sperm: clear run wave, stretch on jump, squash on land.
 * Tail uses a history buffer so it lags behind the head like a real flagellum.
 */
export const ToonSperm: React.FC<ToonSpermProps> = ({
  speed = 1,
  scale = 1,
  isJumping = false,
  animState,
  landSquash,
  lateralTilt,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Mesh>(null);
  const tailGroupRef = useRef<THREE.Group>(null);
  const tailSegRefs = useRef<(THREE.Mesh | null)[]>(Array(TAIL_COUNT).fill(null));

  const xHistRef = useRef(new Float32Array(HIST_SIZE));
  const yHistRef = useRef(new Float32Array(HIST_SIZE));
  const histPtrRef = useRef(0);
  const runPhaseRef = useRef(0);

  const headGeo = useMemo(() => new THREE.SphereGeometry(0.52, 32, 32), []);
  const headOutlineGeo = useMemo(() => new THREE.SphereGeometry(0.52, 32, 32), []);
  const eyeGeo = useMemo(() => new THREE.SphereGeometry(0.09, 16, 16), []);
  const pupilGeo = useMemo(() => new THREE.SphereGeometry(0.048, 10, 10), []);
  const hlGeo = useMemo(() => new THREE.SphereGeometry(0.022, 8, 8), []);
  const nucleusGeo = useMemo(() => new THREE.SphereGeometry(0.22, 20, 20), []);
  const outerGlowGeo = useMemo(() => new THREE.SphereGeometry(0.62, 24, 24), []);
  const innerGlowGeo = useMemo(() => new THREE.SphereGeometry(0.54, 24, 24), []);
  const tailGeos = useMemo(
    () =>
      Array.from({ length: TAIL_COUNT }, (_, i) => {
        const r = 0.175 * Math.pow(0.87, i);
        return new THREE.SphereGeometry(Math.max(0.035, r), 12, 10);
      }),
    []
  );

  const bodyMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#F7FBFF',
        roughness: 0.34,
        metalness: 0,
        emissive: '#5D78A8',
        emissiveIntensity: 0.22,
        depthTest: false,
        depthWrite: false,
      }),
    []
  );

  const outlineMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#24304A',
        side: THREE.BackSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1,
      }),
    []
  );

  const eyeWhiteMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), []);
  const eyeBlackMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#111111' }), []);
  const eyeHlMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFFFFF' }), []);

  const nucleusMat = useMemo(
    () =>
      new THREE.MeshToonMaterial({
        color: '#BFC8FF',
        emissive: '#8899FF',
        emissiveIntensity: 0.28,
      }),
    []
  );

  const outerGlowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#AEE3FF',
        transparent: true,
        opacity: 0.1,
        side: THREE.BackSide,
        depthTest: false,
        depthWrite: false,
      }),
    []
  );
  const innerGlowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#DDEEFF',
        transparent: true,
        opacity: 0.14,
        side: THREE.BackSide,
        depthTest: false,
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
        depthTest: false,
        depthWrite: false,
      }),
    []
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 20);
    const spd = Math.max(speed, 0.4);
    const anim = animState?.current ?? (isJumping ? 'jump' : 'run');
    const inAir = anim === 'jump' || anim === 'fall';

    const runFreq = inAir ? 2.2 : 5.2 + spd * 0.35;
    runPhaseRef.current += dt * runFreq;
    const phase = runPhaseRef.current;

    const lx = lateralTilt?.current ?? 0;
    const ptr = (histPtrRef.current + 1) % HIST_SIZE;
    histPtrRef.current = ptr;

    const bobAmp = inAir ? 0.015 : 0.055;
    const headBob = Math.sin(phase * 1.15) * bobAmp;
    xHistRef.current[ptr] = lx;
    yHistRef.current[ptr] = headBob;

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

      if (anim === 'jump') {
        targetScaleY = 1.38;
        targetScaleXZ = 0.72;
      } else if (anim === 'fall') {
        targetScaleY = 0.88;
        targetScaleXZ = 1.12;
      } else if (anim === 'land' && squeeze > 0) {
        targetScaleY = 1.0 - squeeze * 0.48;
        targetScaleXZ = 1.0 + squeeze * 0.55;
      } else {
        const stride = Math.sin(phase * 2) * 0.04;
        targetScaleY = 1.0 + stride;
        targetScaleXZ = 1.0 - stride * 0.6;
      }

      const lerpF = anim === 'land' ? 0.32 : anim === 'jump' ? 0.2 : 0.14;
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

    if (tailGroupRef.current) {
      let prevX = 0;
      let prevY = 0;
      let prevZ = 0;

      const waveAmp = (inAir ? 0.12 : 0.22) * (0.7 + spd * 0.15);
      const waveFreq = 3.8 + spd * 0.25;

      for (let i = 0; i < TAIL_COUNT; i++) {
        const seg = tailSegRefs.current[i];
        if (!seg) continue;

        const t = i / (TAIL_COUNT - 1);
        const delay = (i + 1) * 4;
        const histI = ((ptr - delay) % HIST_SIZE + HIST_SIZE) % HIST_SIZE;
        const sampledLX = xHistRef.current[histI] ?? 0;
        const sampledBob = yHistRef.current[histI] ?? 0;

        const lagX = (sampledLX - lx) * (1.1 + t * 0.6);
        const wave =
          Math.sin(phase * waveFreq - i * 0.55) * waveAmp * (0.35 + t * 0.9);
        const verticalWave =
          Math.cos(phase * (waveFreq * 0.7) - i * 0.4) * waveAmp * 0.35 * (0.4 + t);

        const segZ = 0.32 + i * SEG_SPACING;
        const segX = lagX + wave;
        const segY = sampledBob * (1 - t * 0.35) + verticalWave;

        seg.position.set(segX, segY, segZ);

        if (i === 0) {
          const dx = segX;
          const dy = segY - (headRef.current?.position.y ?? 0);
          const dz = segZ;
          seg.rotation.z = Math.atan2(dx, dz) * 0.7;
          seg.rotation.x = Math.atan2(dy, dz) * 0.7 + Math.PI / 2;
        } else {
          const dx = segX - prevX;
          const dy = segY - prevY;
          const dz = segZ - prevZ;
          seg.rotation.z = Math.atan2(dx, dz) * 0.85;
          seg.rotation.x = Math.atan2(dy, dz) * 0.85 + Math.PI / 2;
        }

        prevX = segX;
        prevY = segY;
        prevZ = segZ;
      }
    }
  });

  return (
    <group ref={groupRef} scale={scale * 0.82} frustumCulled={false} renderOrder={10}>
      <mesh geometry={outerGlowGeo} material={outerGlowMat} position={[0, 0.1, 0]} renderOrder={0} frustumCulled={false} />
      <mesh geometry={innerGlowGeo} material={innerGlowMat} position={[0, 0.1, 0]} renderOrder={0} frustumCulled={false} />

      <group ref={bodyRef} position={[0, 0, 0]}>
        <mesh ref={headRef} geometry={headGeo} material={bodyMat} position={[0, 0.1, -0.05]} renderOrder={11} frustumCulled={false}>
          <mesh geometry={headOutlineGeo} material={outlineMat} scale={[1.08, 1.08, 1.08]} frustumCulled={false} />
          <mesh geometry={nucleusGeo} material={nucleusMat} position={[0, 0.04, 0]} frustumCulled={false} />

          <group position={[-0.19, 0.14, 0.38]}>
            <mesh geometry={eyeGeo} material={eyeWhiteMat} frustumCulled={false}>
              <mesh geometry={pupilGeo} material={eyeBlackMat} position={[0.01, -0.01, 0.04]} frustumCulled={false} />
              <mesh geometry={hlGeo} material={eyeHlMat} position={[-0.02, 0.03, 0.07]} frustumCulled={false} />
            </mesh>
          </group>

          <group position={[0.2, 0.15, 0.4]}>
            <mesh geometry={eyeGeo} material={eyeWhiteMat} frustumCulled={false}>
              <mesh geometry={pupilGeo} material={eyeBlackMat} position={[0.01, -0.015, 0.06]} frustumCulled={false} />
              <mesh geometry={hlGeo} material={eyeHlMat} position={[-0.025, 0.035, 0.08]} frustumCulled={false} />
            </mesh>
          </group>
        </mesh>
      </group>

      <group ref={tailGroupRef} position={[0, 0, 0]} renderOrder={12}>
        {Array.from({ length: TAIL_COUNT }, (_, i) => (
          <mesh
            key={i}
            ref={(el) => {
              tailSegRefs.current[i] = el;
            }}
            geometry={tailGeos[i]}
            material={tailMat}
            frustumCulled={false}
          >
            <mesh geometry={tailGeos[i]} material={outlineMat} scale={[1.15, 1.15, 1.15]} frustumCulled={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
};

export default ToonSperm;
