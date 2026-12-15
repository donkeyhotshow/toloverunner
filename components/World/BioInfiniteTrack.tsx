import React, { useMemo, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color } from 'three';
import { roadVertexShader, roadFragmentShader } from './shaders/roadShaders';
import { wallVertexShader, wallFragmentShader } from './shaders/wallShaders';
import { ROAD_SURFACE_Y, getTrackLayout } from './trackLayout';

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
    const uniforms = useMemo(() => ({
      uOffset: { value: 0 },
      uLanes: { value: laneCount },
      uColor1: { value: new Color('#23233F') },
      uColor2: { value: new Color('#46436C') },
      uAccent: { value: new Color('#79D5EA') },
      uBioCyan: { value: new Color('#D078AA') },
      uFogColor: { value: new Color('#25152A') },
    }), [laneCount]);

    useFrame(({ scene }) => {
      uniforms.uOffset.value = distanceRef.current;
      if (scene.fog) uniforms.uFogColor.value.copy(scene.fog.color);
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
