import React, { useMemo, useRef } from 'react';
import { Group, Mesh } from 'three';
import { useFrame } from '@react-three/fiber';
import { ToonSperm } from '../player/ToonSperm';
import { useStore } from '../../store';
import { powerupAuraOpacity } from './powerupAura';
import { GameStatus } from '../../types';

export interface PlayerProps {
  totalDistance?: number;
  playerY?: number;
  isJumping?: boolean;
}

export const Player: React.FC<PlayerProps> = ({ 
  totalDistance = 0, 
  playerY = 0.5, 
  isJumping = false 
}) => {
  const meshRef = useRef<Group>(null);
  const auraRef = useRef<Group>(null);
  const visualElapsedTime = useRef(0);
  const reducedMotion = useMemo(() => (typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false }), []);
  const shieldTimer = useStore(s => s.shieldActive ? s.shieldTimer : 0);
  const magnetTimer = useStore(s => s.magnetActive ? s.magnetTimer : 0);
  const nitroTimer = useStore(s => s.speedBoostActive ? s.speedBoostTimer : 0);

  useFrame((_, delta) => {
    if (useStore.getState().status === GameStatus.PAUSED) return;
    visualElapsedTime.current += Math.max(0, delta);
    const elapsedTime = visualElapsedTime.current;
    if (meshRef.current) {
      // Deterministic Y lock and rotation wobble
      meshRef.current.position.y = playerY;
      meshRef.current.rotation.z = Math.sin(totalDistance * 0.05) * 0.05;
    }
    if (auraRef.current) {
      auraRef.current.visible = shieldTimer > 0 || magnetTimer > 0 || nitroTimer > 0;
      auraRef.current.scale.setScalar(0.82 * (reducedMotion.matches ? 1 : 1 + Math.sin(elapsedTime * 4) * 0.025));
      const children = auraRef.current.children;
      for (let i = 0; i < children.length; i++) {
        const child = children[i];
        if (!(child instanceof Mesh)) continue;
        const remaining = child.userData.powerupType === 'shield' ? shieldTimer
          : child.userData.powerupType === 'magnet' ? magnetTimer
          : child.userData.powerupType === 'nitro' ? nitroTimer : 0;
        const material = child.material;
        if (Array.isArray(material)) continue;
        const baseOpacity = typeof material.userData.powerupBaseOpacity === 'number'
          ? material.userData.powerupBaseOpacity
          : material.opacity;
        material.userData.powerupBaseOpacity = baseOpacity;
        material.opacity = reducedMotion.matches ? baseOpacity : powerupAuraOpacity(baseOpacity, remaining, elapsedTime);
      }
    }
  });

  return (
    <group ref={meshRef}>
      <ToonSperm scale={1} isJumping={isJumping} />
      <group ref={auraRef} position={[0, 0.69, 0]} visible={false}>
        {shieldTimer > 0 && <mesh scale={1.18} userData={{ powerupType: 'shield' }}>
          <sphereGeometry args={[0.62, 20, 14]} />
          <meshBasicMaterial color="#5bd7ff" transparent opacity={0.28} depthWrite={false} wireframe />
        </mesh>}
        {magnetTimer > 0 && <mesh rotation={[Math.PI / 2, 0, 0]} userData={{ powerupType: 'magnet' }}>
          <torusGeometry args={[0.72, 0.045, 8, 28]} />
          <meshBasicMaterial color="#d27aff" transparent opacity={0.85} depthWrite={false} />
        </mesh>}
        {nitroTimer > 0 && <mesh rotation={[0, 0, -0.52]} userData={{ powerupType: 'nitro' }}>
          <torusGeometry args={[0.58, 0.026, 6, 40, Math.PI * 1.42]} />
          <meshBasicMaterial color="#ffb52e" transparent opacity={0.72} depthWrite={false} />
        </mesh>
        <mesh rotation={[0, Math.PI * 0.12, Math.PI + 0.52]} userData={{ powerupType: 'nitro' }}>
          <torusGeometry args={[0.58, 0.026, 6, 40, Math.PI * 1.42]} />
          <meshBasicMaterial color="#ffe08a" transparent opacity={0.58} depthWrite={false} />
        </mesh>}
      </group>
    </group>
  );
};

Player.displayName = 'Player';
