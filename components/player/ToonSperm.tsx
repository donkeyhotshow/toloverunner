import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AnimState } from './PlayerController';
import { runnerScaleY } from './runnerPose';
import { damp } from '../../utils/damp';

export interface ToonSpermProps {
  speed?: number;
  scale?: number;
  isJumping?: boolean;
  animState?: React.MutableRefObject<AnimState>;
  landSquash?: React.MutableRefObject<number>;
  lateralTilt?: React.MutableRefObject<number>;
  sliding?: React.MutableRefObject<boolean>;
  dash?: React.MutableRefObject<boolean>;
  frozen?: boolean;
}

const TAIL_RINGS = 22;
const TAIL_SIDES = 8;
const TAIL_LENGTH = 2.55;
const HEAD_RADIUS = 0.57;
const HEAD_OUTLINE_SCALE = 1.055;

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
  dash,
  frozen = false,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Mesh>(null);
  const faceRef = useRef<THREE.Group>(null);
  const cameraInFace = useRef(new THREE.Vector3());
  const leftEye = useRef<THREE.Group>(null);
  const rightEye = useRef<THREE.Group>(null);
  const runPhaseRef = useRef(0);
  const timeRef = useRef(0);
  const styleRef = useRef({ amplitude: 0.32, drag: 0, length: TAIL_LENGTH });

  const headGeo = useMemo(() => new THREE.SphereGeometry(HEAD_RADIUS, 24, 20), []);
  const headOutlineGeo = useMemo(() => new THREE.SphereGeometry(HEAD_RADIUS, 24, 20), []);
  const eyeGeo = useMemo(() => new THREE.SphereGeometry(0.116, 16, 12), []);
  const pupilGeo = useMemo(() => new THREE.SphereGeometry(0.060, 10, 10), []);
  const hlGeo = useMemo(() => new THREE.SphereGeometry(0.022, 8, 8), []);
  const outerGlowGeo = useMemo(() => new THREE.SphereGeometry(0.62, 24, 24), []);
  const tailGeo = useMemo(() => createTailGeometry(), []);

  const bodyMat = useMemo(() => {
    const material = new THREE.MeshStandardMaterial({
      color: '#CFE5F0',
      roughness: 0.31,
      metalness: 0,
      emissive: '#729DC3',
      emissiveIntensity: 0.22,
    });
    // Soft teal edge light reads the silhouette even with the face turned away.
    // This stays in the head pass and adds no extra mesh or transparency sorting.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float pearlRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);
        float pearlSplit = smoothstep(-0.65, 0.65, normal.x);
        totalEmissiveRadiance += mix(vec3(0.17, 0.34, 0.60), vec3(0.17, 0.76, 0.84), pearlSplit) * pearlRim * 0.38;`
      );
    };
    return material;
  }, []);

  const outlineMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#313358',
        side: THREE.BackSide,
      }),
    []
  );

  const smileGeo = useMemo(() => new THREE.TorusGeometry(0.107, 0.021, 6, 16, Math.PI * 0.72), []);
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
        color: '#BCECF5',
        roughness: 0.28,
        metalness: 0,
        emissive: '#497DA5',
        emissiveIntensity: 0.16,
      }),
    []
  );

  useFrame(({ camera }, delta) => {
    if (frozen) return;
    const dt = Math.min(delta, 1 / 20);
    timeRef.current += dt;
    const spd = THREE.MathUtils.clamp(speed > 4 ? speed / 32 : speed, 0.4, 2.4);
    const anim = animState?.current ?? (isJumping ? 'jump' : 'run');
    const inAir = anim !== 'run';
    const isSliding = sliding?.current ?? false;
    const isDashing = dash?.current ?? false;
    const turn = lateralTilt?.current ?? 0;
    runPhaseRef.current += dt * (isDashing ? 12 : inAir ? 5 : 7 + spd * 1.9);
    const phase = runPhaseRef.current;
    const headBob = Math.sin(phase * 1.1) * (isSliding ? 0.009 : inAir ? 0.012 : 0.032);
    const pitch = isSliding ? 0.09 : anim === 'jump' ? -0.24 : anim === 'fall' ? 0.22 : -0.06;
    const flash = isDashing ? 1 : 0;
    bodyMat.emissiveIntensity = damp(bodyMat.emissiveIntensity, 0.31 + 0.68 * flash, 16, dt);
    tailMat.emissiveIntensity = damp(tailMat.emissiveIntensity, 0.17 + 0.78 * flash, 16, dt);

    if (headRef.current) {
      headRef.current.position.y = headBob;
      headRef.current.rotation.x = damp(headRef.current.rotation.x, pitch, 10, dt);
      headRef.current.rotation.y = damp(headRef.current.rotation.y, -turn * 0.28, 12, dt);
      headRef.current.rotation.z = Math.sin(phase * 0.75) * 0.038;
    }

    if (bodyRef.current) {
      const squeeze = landSquash?.current ?? 0;
      const targetY = runnerScaleY(anim, isSliding, isDashing, squeeze);
      const targetWidth = Math.min(1.18, 1 / Math.sqrt(targetY));
      const rate = isSliding || squeeze > 0 ? 23 : 13;
      const pose = bodyRef.current;
      pose.scale.set(
        damp(pose.scale.x, targetWidth, rate, dt),
        damp(pose.scale.y, targetY, rate, dt),
        damp(pose.scale.z, isDashing ? 1.22 : isSliding ? 1.18 : targetWidth, rate, dt)
      );
      pose.rotation.z = damp(pose.rotation.z, -turn * 0.24, 12, dt);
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
        const blink = 1 - 0.84 * Math.max(0, 1 - Math.abs(blinkClock - 3.72) / 0.095);
        if (leftEye.current) leftEye.current.scale.y = blink;
        if (rightEye.current) rightEye.current.scale.y = blink;
      }
    }

    const style = styleRef.current;
    style.amplitude = damp(style.amplitude, isDashing ? 0.20 : isSliding ? 0.13 : inAir ? 0.27 : 0.38, 12, dt);
    style.drag = damp(style.drag, turn, 8, dt);
    style.length = damp(style.length, TAIL_LENGTH * (isDashing ? 1.18 : isSliding ? 0.93 : 1), 10, dt);
    const positions = tailGeo.getAttribute('position');
    for (let i = 0; i < TAIL_RINGS; i++) {
      const t = i / (TAIL_RINGS - 1);
      const x = (Math.sin(phase - t * 6.2) * style.amplitude - style.drag * 0.84) * t;
      const y = headBob - 0.32 * (1 - t) + (Math.cos(phase - t * 6.2) * (isSliding ? 0.035 : 0.12) + (anim === 'jump' ? -0.07 : 0.04)) * t;
      // The first ring is inside the head. Curvature and taper grow smoothly.
      const z = 0.25 + style.length * t;
      const radius = 0.122 * (1 - t) ** 1.4 + 0.011;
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

      <group ref={bodyRef} position={[0, HEAD_RADIUS * HEAD_OUTLINE_SCALE + 0.026, 0]}>
        <mesh geometry={outerGlowGeo} material={outerGlowMat} frustumCulled={false} />
        <mesh ref={headRef} name="RunnerHead" geometry={headGeo} material={bodyMat} position={[0, 0, -0.015]} renderOrder={11} frustumCulled={false}>
          <mesh geometry={headOutlineGeo} material={outlineMat} scale={HEAD_OUTLINE_SCALE} frustumCulled={false} />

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
            <mesh geometry={smileGeo} material={eyeBlackMat} position={[0, 0.055, 0.56]} rotation={[0, 0, Math.PI * 1.14]} />
          </group>
        </mesh>
        <mesh name="RunnerTail" geometry={tailGeo} material={tailMat} frustumCulled={false} />
      </group>
    </group>
  );
};

export default ToonSperm;
