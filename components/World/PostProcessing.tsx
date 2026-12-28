/**
 * PostProcessing - Pure Cel-shading Style
 *
 * Comic-inspired vignette and short chromatic impulses on hit/dash.
 * Effect intensities are refs and mutated in useFrame to avoid React renders.
 */
import React, { useEffect, useRef, useState } from 'react';
import { EffectComposer, Vignette, ChromaticAberration } from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { useFrame } from '@react-three/fiber';
import { Vector2 } from 'three';
import { useStore } from '../../store';
import { getPerformanceManager } from '../../infrastructure/performance/PerformanceManager';
import { getComposerSamples } from '../../core/performance/qualityRenderScale';
import type { VignetteEffect, ChromaticAberrationEffect } from 'postprocessing';
import { eventBus } from '../../utils/eventBus';

const CA_OFFSET = new Vector2(0, 0);

export const PostProcessing: React.FC = (): React.ReactElement | null => {
  const hitIntensityRef = useRef(0);
  const perfectIntensityRef = useRef(0);
  const caIntensityRef = useRef(0);
  const vignetteRef = useRef<InstanceType<typeof VignetteEffect>>(null);
  const caRef = useRef<InstanceType<typeof ChromaticAberrationEffect>>(null);
  const speedRef = useRef(30);
  const speed = useStore(s => s.speed || 30);
  useEffect(() => { speedRef.current = speed; }, [speed]);

  const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
  const [quality, setQuality] = useState(() => getPerformanceManager().getCurrentQuality());
  useEffect(() => {
    const sync = () => setQuality(getPerformanceManager().getCurrentQuality());
    window.addEventListener('tolove:quality-changed', sync);
    return () => window.removeEventListener('tolove:quality-changed', sync);
  }, []);
  // Chromatic aberration stays off on touch devices (it softens small pickups).
  // MSAA follows the adaptive quality tier everywhere: the composer owns the scene
  // buffers, so this is the only anti-aliasing that reaches the picture.
  const multisampling = getComposerSamples(quality);

  useEffect(() => {
    const unsubHit = eventBus.on('player:hit', () => {
      hitIntensityRef.current = 0.45;
      caIntensityRef.current = 0.45;
    });
    const unsubPerfect = eventBus.on('player:perfect', () => { perfectIntensityRef.current = 0.6; });
    const unsubDash = eventBus.on('player:dash', () => { caIntensityRef.current = 0.7; });
    return () => { unsubHit(); unsubPerfect(); unsubDash(); };
  }, []);

  useFrame((state, delta) => {
    hitIntensityRef.current = Math.max(0, hitIntensityRef.current - delta * 6);
    perfectIntensityRef.current = Math.max(0, perfectIntensityRef.current - delta * 4.8);
    caIntensityRef.current = Math.max(0, caIntensityRef.current - delta * 16);
    const vignette = vignetteRef.current;
    if (vignette) {
      const pulse = Math.sin(state.clock.elapsedTime * speedRef.current * 0.08) * 0.05;
      const target = 0.3 + hitIntensityRef.current * 0.5 - perfectIntensityRef.current * 0.1;
      const effect = vignette as unknown as { offset: number; darkness: number };
      effect.offset = 0.4 + pulse;
      effect.darkness = Math.max(0, target);
    }
    const ca = caRef.current;
    if (ca) {
      const offset = caIntensityRef.current * 0.004;
      CA_OFFSET.set(offset, offset);
      (ca as unknown as { offset: Vector2 }).offset = CA_OFFSET;
    }
  });

  return <EffectComposer enableNormalPass={false} stencilBuffer={false} multisampling={multisampling}>
    <Vignette ref={vignetteRef as unknown as React.RefObject<typeof VignetteEffect>} offset={0.4} darkness={0.3} />
    {!isCoarsePointer ? (
      <ChromaticAberration ref={caRef as unknown as React.RefObject<typeof ChromaticAberrationEffect>} blendFunction={BlendFunction.NORMAL} offset={CA_OFFSET} radialModulation={false} modulationOffset={0} />
    ) : <></>}
  </EffectComposer>;
};
