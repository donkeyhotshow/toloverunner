import { visualDelta } from '../../utils/visualTime';
import React, { useEffect, useRef } from 'react';
import { MicroPlankton } from '../Effects/MicroPlankton';
import { useStore } from '../../store';
import { useBiomeTransition } from '../../hooks/useBiomeManager';
import { useFrame } from '@react-three/fiber';
import { blendTowardTunnelHaze } from '../../core/visual/legacyBiomePaletteBridge';
import type { AmbientLight, PointLight, DirectionalLight } from 'three';

/**
 * MVP environment: organic vessel lighting + fog that hides chunk pop-in.
 * Slight key/fill separation so the player and road read against the tunnel.
 */
export const Environment: React.FC = () => {
  const { colors, biomeData } = useBiomeTransition();
  const speed = useStore(s => s.speed || 30);

  const ambientRef = useRef<AmbientLight>(null);
  const pointLightRef = useRef<PointLight>(null);
  const keyLightRef = useRef<DirectionalLight>(null);

  useEffect(() => {
    performance.mark('tolove:environment-ready');
  }, []);

  // Higher speed → slightly denser fog (hides far pop-in, sells velocity)
  const dynamicFogDensity = Math.max(0.0045, biomeData.fogDensity) + (speed - 30) * 0.0001;

  const lightClock = useRef(0);
  const fogDensityRef = useRef(dynamicFogDensity);
  useFrame((state, delta) => {
    if (!document.hidden) lightClock.current += visualDelta(delta);
    const time = lightClock.current;

    // Keep fog density in the same continuous transition as the biome palette.
    // Mutating the existing FogExp2 avoids a React render on every frame.
    const targetFogDensity = Math.max(0.0045, biomeData.fogDensity) + (speed - 30) * 0.0001;
    const fogBlend = 1 - Math.exp(-Math.max(0, delta) * 0.7);
    fogDensityRef.current += (targetFogDensity - fogDensityRef.current) * fogBlend;
    const sceneFog = state.scene.fog;
    if (sceneFog && 'density' in sceneFog) sceneFog.density = fogDensityRef.current;

    if (ambientRef.current) {
      const flicker = Math.sin(time * 8) * 0.04 + 0.96;
      ambientRef.current.intensity = 2.8 * flicker;
    }

    if (pointLightRef.current) {
      pointLightRef.current.position.copy(state.camera.position);
      pointLightRef.current.position.y += 1.5;
      pointLightRef.current.position.z -= 4;
      const flicker = Math.cos(time * 6) * 0.08 + 0.92;
      pointLightRef.current.intensity = 2.4 * flicker;
    }

    if (keyLightRef.current) {
      // Soft pulse on key so the road material catches light
      keyLightRef.current.intensity = 2.2 + Math.sin(time * 1.5) * 0.15;
    }
  });

  return (
    <>
      <fogExp2 attach="fog" color={colors.fog} density={fogDensityRef.current} />
      {/* Background shows through the open far end of the tunnel: it must match the tunnel haze, not the raw biome fog, or a dark-red disc appears around the horizon. */}
      <color attach="background" args={[blendTowardTunnelHaze('#' + colors.fog.getHexString())]} />

      <MicroPlankton />

      {/* Fill — biome tinted, not overblown */}
      <ambientLight ref={ambientRef} intensity={2.8} color={colors.light} />

      {/* Hemisphere for depth (top vs ground) */}
      <hemisphereLight
        intensity={1.4}
        color={colors.primary}
        groundColor={colors.secondary}
      />

      {/* Intimate vessel light following camera */}
      <pointLight
        ref={pointLightRef}
        intensity={2.4}
        distance={45}
        decay={2}
        color={colors.accent}
      />

      {/* Key / rim — fixed, reads silhouette of player on road */}
      <directionalLight
        ref={keyLightRef}
        position={[4, 40, 12]}
        intensity={2.2}
        color={colors.light}
        castShadow={false}
      />

      {/* Soft back-rim so sperm outline separates from tunnel */}
      <directionalLight
        position={[-6, 8, -10]}
        intensity={0.9}
        color="#AEE3FF"
        castShadow={false}
      />
    </>
  );
};
