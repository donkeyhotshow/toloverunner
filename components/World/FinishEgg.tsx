/**
 * @license SPDX-License-Identifier: Apache-2.0
 */
import React, { useLayoutEffect, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Matrix4, type Group, type InstancedMesh } from 'three';
import { GameStatus } from '../../types';
import { useStore } from '../../store';
import { InkOutline } from './InkOutline';
import { distantEggZ, EGG_HEIGHT } from './organicCourse';

interface FinishEggProps {
  distanceRef: MutableRefObject<number>;
}

const CORONA = Array.from({ length: 15 }, (_, i) => {
  const angle = i / 15 * Math.PI * 2;
  return {
    position: [Math.cos(angle) * 4.2, Math.sin(angle) * 3.65, -0.22] as [number, number, number],
    size: 0.53 + (i % 3) * 0.055,
  };
});

/** A living landmark on the vanishing point, never an object to collect. */
export function FinishEgg({ distanceRef }: FinishEggProps) {
  const group = useRef<Group>(null);
  const corona = useRef<InstancedMesh>(null);
  const t = useRef(0);
  useLayoutEffect(() => {
    const mesh = corona.current;
    if (!mesh) return;
    const transform = new Matrix4();
    const amber = new Color('#FFAD68');
    const gold = new Color('#F8C47D');
    CORONA.forEach((cell, index) => {
      transform.makeScale(cell.size, cell.size, cell.size).setPosition(...cell.position);
      mesh.setMatrixAt(index, transform);
      mesh.setColorAt(index, index % 4 === 0 ? amber : gold);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, []);
  useFrame((_, dt) => {
    const landmark = group.current;
    if (!landmark) return;
    if (useStore.getState().status === GameStatus.PLAYING) t.current += Math.min(dt, 0.05);
    landmark.position.z = distantEggZ(distanceRef.current);
    landmark.position.y = EGG_HEIGHT + Math.sin(t.current * 1.45) * 0.28;
    landmark.scale.setScalar(1 + Math.sin(t.current * 2.1) * 0.025);
  });

  return (
    <group name="DistantEggLandmark" ref={group} position={[0, EGG_HEIGHT, distantEggZ(0)]}>
      <mesh scale={[1.18, 1.04, 0.20]} position={[0, 0, -0.6]}>
        <sphereGeometry args={[4.25, 24, 14]} />
        <meshBasicMaterial color="#DC784D" toneMapped={false} />
        <InkOutline pixels={2.2} name="EggCoronaInk" />
      </mesh>
      <instancedMesh ref={corona} args={[undefined, undefined, CORONA.length]}>
        <sphereGeometry args={[1, 9, 6]} />
        <meshBasicMaterial color="#FFFFFF" toneMapped={false} />
      </instancedMesh>
      <mesh scale={[1.12, 1.0, 0.36]} position={[0, 0, 0.28]} name="LandmarkEggBody">
        <sphereGeometry args={[3.62, 24, 14]} />
        <meshBasicMaterial color="#FFE8A6" toneMapped={false} />
        <InkOutline pixels={1.6} name="EggBodyInk" />
      </mesh>
      <mesh scale={[1.13, 0.94, 0.27]} position={[0, -0.30, 1.44]}>
        <sphereGeometry args={[2.72, 22, 13]} />
        <meshBasicMaterial color="#FFB683" toneMapped={false} />
      </mesh>
      {[-1, 1].map(side => (
        <React.Fragment key={side}>
          <mesh position={[side * 0.91, 0.39, 2.1]} scale={[0.37, 0.52, 0.16]}>
            <sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#321C32" toneMapped={false} />
          </mesh>
          <mesh position={[side * 0.91 - 0.09, 0.53, 2.25]} scale={[0.11, 0.15, 0.08]}>
            <sphereGeometry args={[1, 8, 6]} /><meshBasicMaterial color="#FFF8E6" toneMapped={false} />
          </mesh>
          <mesh position={[side * 1.59, -0.24, 2.07]} scale={[0.31, 0.15, 0.08]}>
            <sphereGeometry args={[1, 9, 6]} /><meshBasicMaterial color="#E6817F" toneMapped={false} />
          </mesh>
        </React.Fragment>
      ))}
      <mesh position={[0, -0.34, 2.25]} rotation={[0, 0, Math.PI * 1.16]}>
        <torusGeometry args={[0.43, 0.095, 6, 12, Math.PI * 0.68]} />
        <meshBasicMaterial color="#321C32" toneMapped={false} />
      </mesh>
      <mesh position={[-1.65, 2.13, 1.1]} rotation={[0, 0, 0.4]} scale={[0.78, 0.22, 0.15]}>
        <sphereGeometry args={[1, 10, 8]} /><meshBasicMaterial color="#FFF5D2" toneMapped={false} />
      </mesh>
    </group>
  );
}

export default FinishEgg;
