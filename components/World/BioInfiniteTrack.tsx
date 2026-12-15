/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * BioInfiniteTrack — Infinite road with InstancedMesh pooling
 * Architecture:
 *   - InstancedMesh: 1 draw call for road, 2 for walls
 *   - Ring buffer recycling: segments that pass behind camera move to front
 *   - Shared geometry + material across all instances
 *   - Flat geometry (Y=0) for stable physics
 *   - All visual effects in fragment shader (zero CPU cost)
 */

import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  roadVertexShader,
  roadFragmentShader,
} from './shaders/roadShaders';import {
  wallVertexShader,
  wallFragmentShader,
} from './shaders/wallShaders';

export interface BioInfiniteTrackProps {
  playerZ: number;
  /** Movement speed (units/sec) */
  speed?: number;
  /** Road width */
  width?: number;
  laneCount?: number;
  /** Single segment length */
  segmentLength?: number;
  /** Number of segments in pool */
  segmentCount?: number;
  /** Enable tunnel walls */
  enableWalls?: boolean;
  /** Tunnel wall height */
  wallHeight?: number;
}

function createRoadGeometry(
  width: number,
  segmentLength: number,
  segW: number,
  segL: number
): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, segmentLength, segW, segL);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function createWallGeometry(
  height: number,
  segmentLength: number,
  segL: number
): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(0.6, height, segmentLength, 1, 4, segL);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export const BioInfiniteTrack: React.FC<BioInfiniteTrackProps> = React.memo(
  ({
    playerZ,
    speed = 10,
    width = 6,
    laneCount = 3,
    segmentLength = 120,
    segmentCount = 10,
    enableWalls = true,
    wallHeight = 1.35,
  }) => {
    const segmentsW = 4;
    const segmentsL = 64;
    const wallGap = 1.4;
    const roadLift = 0.02;

    const roadMeshRef = useRef<THREE.InstancedMesh>(null);
    const leftWallRef = useRef<THREE.InstancedMesh>(null);
    const rightWallRef = useRef<THREE.InstancedMesh>(null);

    const positionsRef = useRef<number[]>(
      Array.from({ length: segmentCount }, (_, i) => -i * segmentLength)
    );
    const dummy = useMemo(() => new THREE.Object3D(), []);

    const roadGeometry = useMemo(
      () => createRoadGeometry(width, segmentLength, segmentsW, segmentsL),
      [width, segmentLength]
    );

    const wallGeometry = useMemo(
      () => createWallGeometry(wallHeight, segmentLength, segmentsL),
      [wallHeight, segmentLength]
    );

    const roadMaterial = useMemo(
      () =>
        new THREE.ShaderMaterial({
          vertexShader: roadVertexShader,
          fragmentShader: roadFragmentShader,
          uniforms: {
            uTime: { value: 0 },
            uOffset: { value: 0 },
            uSpeed: { value: speed },
            uColor1: { value: new THREE.Color('#17162D') },
            uColor2: { value: new THREE.Color('#342458') },
            uColor3: { value: new THREE.Color('#5B3C84') },
            uAccent: { value: new THREE.Color('#67E8F9') },
            uBioCyan: { value: new THREE.Color('#FF6FB5') },
            uPulseSpeed: { value: 1.5 },
            uStripeFreq: { value: 20.0 },
            uLanes: { value: laneCount },
            uCellScale: { value: 10.0 },
            uGlossiness: { value: 0.6 },
            uFresnelPower: { value: 3.0 },
            uWaveIntensity: { value: 0.3 },
            uCameraPos: { value: new THREE.Vector3() },
          },
          side: THREE.DoubleSide,
          depthWrite: true,
          depthTest: true,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
      [laneCount]
    );

    const wallMaterial = useMemo(
      () =>
        new THREE.ShaderMaterial({
          vertexShader: wallVertexShader,
          fragmentShader: wallFragmentShader,
          uniforms: {
            uTime: { value: 0 },
            uOffset: { value: 0 },
            uSpeed: { value: speed },
            uColor1: { value: new THREE.Color('#0B1220') },
            uColor2: { value: new THREE.Color('#172554') },
            uColor3: { value: new THREE.Color('#1E3A5F') },
            uAccent: { value: new THREE.Color('#3B82F6') },
            uBioCyan: { value: new THREE.Color('#0E7490') },
            uPulseSpeed: { value: 1.5 },
            uCellScale: { value: 5.0 },
            uGlossiness: { value: 0.3 },
            uFresnelPower: { value: 2.0 },
            uWaveIntensity: { value: 0.2 },
          },
          side: THREE.DoubleSide,
          depthWrite: true,
          depthTest: true,
        }),
      []
    );

    useEffect(() => {
      return () => {
        roadMaterial.dispose();
        wallMaterial.dispose();
      };
    }, [roadMaterial, wallMaterial]);

    useEffect(() => {
      if (!roadMeshRef.current) return;

      const positions = positionsRef.current;
      for (let i = 0; i < segmentCount; i++) {
        dummy.position.set(0, roadLift, positions[i]!);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        roadMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      roadMeshRef.current.instanceMatrix.needsUpdate = true;

      if (leftWallRef.current && rightWallRef.current) {
        const wX = width / 2 + wallGap;
        for (let i = 0; i < segmentCount; i++) {
          dummy.position.set(-wX, wallHeight / 2, positions[i]!);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          leftWallRef.current.setMatrixAt(i, dummy.matrix);

          dummy.position.set(wX, wallHeight / 2, positions[i]!);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          rightWallRef.current.setMatrixAt(i, dummy.matrix);
        }
        leftWallRef.current.instanceMatrix.needsUpdate = true;
        rightWallRef.current.instanceMatrix.needsUpdate = true;
      }
    }, [segmentCount, width, wallHeight, wallGap, roadLift, dummy]);

    const elapsedRef = useRef(0);

    useFrame(({ camera }, rawDelta) => {
      const delta = Math.min(rawDelta, 1 / 20);
      elapsedRef.current += delta;
      const elapsed = elapsedRef.current;

      const ru = roadMaterial.uniforms;
      if (ru.uTime) ru.uTime.value = elapsed;
      if (ru.uOffset) ru.uOffset.value = elapsed * speed;
      if (ru.uSpeed) ru.uSpeed.value = speed;
      if (ru.uCameraPos) ru.uCameraPos.value.copy(camera.position);

      const wu = wallMaterial.uniforms;
      if (wu.uTime) wu.uTime.value = elapsed;
      if (wu.uOffset) wu.uOffset.value = elapsed * speed;
      if (wu.uSpeed) wu.uSpeed.value = speed;

      const positions = positionsRef.current;
      const segLen = segmentLength;
      const movement = speed * delta;
      let maxZ = -Infinity;
      for (let i = 0; i < segmentCount; i++) {
        const nextZ = (positions[i] ?? 0) - movement;
        positions[i] = nextZ;
        if (nextZ > maxZ) maxZ = nextZ;
      }

      for (let i = 0; i < segmentCount; i++) {
        if ((positions[i] ?? 0) < playerZ - segLen * 1.5) {
          positions[i] = Math.round((maxZ + segLen) * 1000) / 1000;
          maxZ = positions[i]!;
        }
      }

      if (roadMeshRef.current) {
        for (let i = 0; i < segmentCount; i++) {
          dummy.position.set(0, roadLift, positions[i]!);
          dummy.rotation.set(-Math.PI / 2, 0, 0);
          dummy.updateMatrix();
          roadMeshRef.current.setMatrixAt(i, dummy.matrix);
        }
        roadMeshRef.current.instanceMatrix.needsUpdate = true;
      }

      if (leftWallRef.current && rightWallRef.current) {
        const wX = width / 2 + wallGap;
        for (let i = 0; i < segmentCount; i++) {
          dummy.position.set(-wX, wallHeight / 2, positions[i]!);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          leftWallRef.current.setMatrixAt(i, dummy.matrix);

          dummy.position.set(wX, wallHeight / 2, positions[i]!);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          rightWallRef.current.setMatrixAt(i, dummy.matrix);
        }
        leftWallRef.current.instanceMatrix.needsUpdate = true;
        rightWallRef.current.instanceMatrix.needsUpdate = true;
      }
    });

    return (
      <group>
        <instancedMesh
          ref={roadMeshRef}
          args={[roadGeometry, roadMaterial, segmentCount]}
          frustumCulled={false}
        />

        {enableWalls && (
          <instancedMesh
            ref={leftWallRef}
            args={[wallGeometry, wallMaterial, segmentCount]}
            frustumCulled={false}
          />
        )}

        {enableWalls && (
          <instancedMesh
            ref={rightWallRef}
            args={[wallGeometry, wallMaterial, segmentCount]}
            frustumCulled={false}
          />
        )}
      </group>
    );
  }
);

BioInfiniteTrack.displayName = 'BioInfiniteTrack';
export default BioInfiniteTrack;
