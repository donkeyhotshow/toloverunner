import React, { useMemo, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color } from 'three';
import { roadVertexShader, roadFragmentShader } from './shaders/roadShaders';
import { wallVertexShader, wallFragmentShader } from './shaders/wallShaders';
import { ROAD_CURVATURE, ROAD_SURFACE_Y, getTrackLayout } from './trackLayout';

interface BioInfiniteTrackProps {
  distanceRef: MutableRefObject<number>;
  width: number;
  laneCount: number;
}

// The runner stays near z=0. One continuous plane covers the visible corridor,
// with distance-based markings that move exactly as far as the obstacles do.
export const BioInfiniteTrack: React.FC<BioInfiniteTrackProps> = React.memo(
  ({ distanceRef, width, laneCount }) => {
    const layout = getTrackLayout(width);
    const isCoarsePointer = useMemo(() => matchMedia('(pointer: coarse)').matches, []);
    const uniforms = useMemo(() => ({
      uOffset: { value: 0 },
      uCurvature: { value: ROAD_CURVATURE },
      uLanes: { value: laneCount },
      uColor1: { value: new Color('#572743') },
      uColor2: { value: new Color('#AA5571') },
      uAccent: { value: new Color('#FFD09D') },
      uBioCyan: { value: new Color('#F39F9B') },
      uFogColor: { value: new Color('#31172B') },
      // Mobile keeps lane guidance but skips fine floor engraving and fibers.
      uDetail: { value: isCoarsePointer ? 0.0 : 1.0 },
    }), [laneCount, isCoarsePointer]);

    useFrame(({ scene }) => {
      uniforms.uOffset.value = distanceRef.current;
      if (scene.fog) uniforms.uFogColor.value.copy(scene.fog.color).multiplyScalar(0.65);
    });

    return (
      <group name="RunnerTrack">
        <mesh name="RunnerRoad" position={[0, ROAD_SURFACE_Y, layout.centerZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[width, layout.length]} />
          <shaderMaterial vertexShader={roadVertexShader} fragmentShader={roadFragmentShader} uniforms={uniforms} />
        </mesh>
        <mesh name="RunnerWallLeft" position={[-layout.wallX, layout.wallHeight / 2, layout.centerZ]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[layout.length, layout.wallHeight]} />
          <shaderMaterial vertexShader={wallVertexShader} fragmentShader={wallFragmentShader} uniforms={uniforms} />
        </mesh>
        <mesh name="RunnerWallRight" position={[layout.wallX, layout.wallHeight / 2, layout.centerZ]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[layout.length, layout.wallHeight]} />
          <shaderMaterial vertexShader={wallVertexShader} fragmentShader={wallFragmentShader} uniforms={uniforms} />
        </mesh>
      </group>
    );
  }
);

BioInfiniteTrack.displayName = 'BioInfiniteTrack';
