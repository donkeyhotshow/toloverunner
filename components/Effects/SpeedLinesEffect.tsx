/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Radial speed lines for velocity and dash feedback.
 */
import React, { useRef, useMemo, useEffect } from 'react';
import { InstancedMesh, PlaneGeometry, MeshBasicMaterial, AdditiveBlending, DoubleSide, Object3D, MathUtils, Group } from 'three';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../../store';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { GameStatus } from '../../types';
import { getPerformanceManager } from '../../infrastructure/performance/PerformanceManager';

const CONFIG = { count: 50, activationSpeed: 15, dashOpacity: 0.9, speedOpacity: 0.4, fadeSpeed: 4, length: 8, width: 0.15, radius: 12, color: 0xF0FFFF, z: -5 } as const;

const SpeedLinesEffect: React.FC = () => {
  const groupRef = useRef<Group>(null);
  const meshRef = useRef<InstancedMesh>(null);
  const opacity = useRef(0);
  const target = useRef(0);
  const geometry = useMemo(() => new PlaneGeometry(CONFIG.width, CONFIG.length), []);
  const material = useMemo(() => new MeshBasicMaterial({ color: CONFIG.color, transparent: true, opacity: 0, blending: AdditiveBlending, side: DoubleSide, depthWrite: false }), []);

  useFrame(({ camera }) => {
    const group = groupRef.current;
    if (!group) return;
    group.position.copy(camera.position);
    group.quaternion.copy(camera.quaternion);
  });

  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new Object3D();
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < CONFIG.count; i++) {
      const angle = i * goldenAngle;
      dummy.position.set(Math.cos(angle) * CONFIG.radius, Math.sin(angle) * CONFIG.radius, CONFIG.z);
      dummy.lookAt(0, 0, CONFIG.z);
      dummy.rotateZ(Math.PI / 2);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(() => {
    const callback = (delta: number) => {
      const mesh = meshRef.current;
      if (!mesh) return;
      const qualityParticles = getPerformanceManager().getQualitySettings().particleCount;
      const activeCount = Math.min(CONFIG.count, Math.max(8, Math.round(qualityParticles / 3)));
      mesh.count = activeCount;
      const state = useStore.getState();
      if (state.status !== GameStatus.PLAYING) target.current = 0;
      else if (state.isDashing) target.current = CONFIG.dashOpacity;
      else if (state.speed >= CONFIG.activationSpeed) target.current = Math.min((state.speed - CONFIG.activationSpeed) / 10, 1) * CONFIG.speedOpacity;
      else target.current = 0;
      opacity.current = MathUtils.lerp(opacity.current, target.current, Math.min(delta, 0.05) * CONFIG.fadeSpeed);
      material.opacity = opacity.current;
    };
    registerGameLoopCallback('renderUpdate', callback);
    return () => unregisterGameLoopCallback('renderUpdate', callback);
  }, [material]);

  return <group ref={groupRef}>
    <instancedMesh ref={meshRef} args={[geometry, material, CONFIG.count]} frustumCulled={false} renderOrder={1000} />
  </group>;
};

SpeedLinesEffect.displayName = 'SpeedLinesEffect';
export default SpeedLinesEffect;
