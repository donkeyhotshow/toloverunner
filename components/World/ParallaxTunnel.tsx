import React, { useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../../store';
import { visualDelta } from '../../utils/visualTime';
import { GameStatus } from '../../types';

/**
 * ParallaxTunnel — Cartoon intestine tunnel with UV-scroll (no mesh movement)
 */

const PATTERN_LENGTH = 200.0;

export const ParallaxTunnel: React.FC<{ distanceRef: MutableRefObject<number> }> = ({ distanceRef }) => {
  const tunnelRef = useRef<THREE.Mesh>(null);
  const visualTimeRef = useRef(0);
  const reducedMotion = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);

  const tunnelGeometry = useMemo(() => {
    // The tunnel wraps the track without encroaching on the lane geometry.
    const geo = new THREE.CylinderGeometry(13, 13, 310, 40, 128, true);
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 5, -112);
    return geo;
  }, []);

  const tunnelMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      uniforms: {
        uTime: { value: 0 },
        uDistance: { value: 0 },
        uPulse: { value: 0 },
        // Inked terracotta folds and lilac shadows: a stylized living wall.
        uColorFlesh:  { value: new THREE.Color('#573049') },
        uColorDeep:   { value: new THREE.Color('#351B35') },
        uColorHighlight: { value: new THREE.Color('#8D526A') },
        uColorGroove: { value: new THREE.Color('#29152B') },
        uColorFog: { value: new THREE.Color('#29152B') },
        uPatternLength: { value: PATTERN_LENGTH },
      },
      vertexShader: `
        precision highp float;

        uniform float uTime;
        uniform float uDistance;
        uniform float uPatternLength;

        varying vec2 vUv;
        varying float vAngle;
        varying vec3 vWorldPos;
        varying float vViewDepth;

        void main() {
          vUv = uv;
          // Angular position around the tube (for cross-section shading)
          vAngle = uv.x * 6.28318;
          vec3 p = position;
          float q = (uDistance - p.z) / uPatternLength;
          // Broad, non-periodic tissue undulation. Avoid full-width repeating
          // folds: they read as hard concentric rings while the camera advances.
          float broadWave = sin(q * 1.7 + sin(vAngle * 1.8) * 0.7 + uTime * 0.12) * 0.10;
          float softWave = sin(q * 3.1 - vAngle * 1.3) * 0.045;
          p.xy -= normalize(vec2(p.x, p.y - 5.0)) * (broadWave + softWave);
          vec4 world = modelMatrix * vec4(p, 1.0);
          vec4 view = viewMatrix * world;
          vWorldPos = world.xyz;
          vViewDepth = -view.z;
          gl_Position = projectionMatrix * view;
        }
      `,
      fragmentShader: `
        precision highp float;

        uniform float uTime;
        uniform float uDistance;
        uniform float uPulse;
        uniform vec3 uColorFlesh;
        uniform vec3 uColorDeep;
        uniform vec3 uColorHighlight;
        uniform vec3 uColorGroove;
        uniform vec3 uColorFog;
        uniform float uPatternLength;

        varying vec2 vUv;
        varying float vAngle;
        varying vec3 vWorldPos;
        varying float vViewDepth;

        void main() {
          vec2 uv = vec2(vUv.x, (uDistance - vWorldPos.z) / uPatternLength);
          float wallLight = 0.5 + 0.5 * sin(vAngle + 0.45);
          float radialLight = pow(max(0.0, cos(vAngle - 1.5708)), 5.0);
          float broadTissue = 0.5 + 0.5 * sin(vAngle * 2.4 + sin(uv.y * 5.0) * 0.8);
          float softVein = abs(sin(vAngle * 2.1 + uv.y * 3.4 + sin(uv.y * 1.7)));
          vec3 baseColor = mix(uColorGroove, uColorFlesh, 0.30 + broadTissue * 0.30 + wallLight * 0.20);
          baseColor = mix(baseColor, uColorDeep, (1.0 - wallLight) * 0.18);
          baseColor = mix(baseColor, uColorDeep * 0.62, (1.0 - smoothstep(0.04, 0.12, softVein)) * 0.12);
          baseColor += uColorHighlight * radialLight * 0.045;
          baseColor += uColorHighlight * uPulse * radialLight * 0.10;

          // Keep detail broad and low contrast; no periodic rib, ring or dot grid.
          float closeDetail = 1.0 - smoothstep(14.0, 54.0, vViewDepth);
          float mottling = sin(vAngle * 3.0 + sin(uv.y * 3.0) * 0.25) * cos(uv.y * 4.0);
          baseColor = mix(baseColor, uColorFlesh * 1.04, smoothstep(0.25, 0.8, mottling) * closeDetail * 0.035);

          float haze = smoothstep(112.0, 260.0, vViewDepth);
          gl_FragColor = vec4(baseColor, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uColorFog, 1.0)).rgb, haze);
        }
      `
    });
  }, []);

  useFrame((state, delta) => {
    const material = tunnelRef.current?.material as THREE.ShaderMaterial;
    if (!material?.uniforms) return;
    if (!document.hidden && !reducedMotion.matches && useStore.getState().status === GameStatus.PLAYING) visualTimeRef.current += visualDelta(delta, .05);
    if (material.uniforms.uTime) material.uniforms.uTime.value = visualTimeRef.current;
    if (material.uniforms.uDistance) material.uniforms.uDistance.value = distanceRef.current;

    if (material.uniforms.uPulse) {
      material.uniforms.uPulse.value = useStore.getState().vitalityPulse || 0;
    }
    const sceneFog = state.scene.fog;
    const background = state.scene.background;
    const fogColor = sceneFog?.color ?? (background instanceof THREE.Color ? background : null);
    if (fogColor && material.uniforms.uColorFog) {
      (material.uniforms.uColorFog.value as THREE.Color).copy(fogColor);
    }
  });

  return (
    <mesh
      name="RunnerTissueTunnel"
      ref={tunnelRef}
      geometry={tunnelGeometry}
      material={tunnelMaterial}
      position={[0, 0, 0]}
      frustumCulled={false}
      matrixAutoUpdate={false}
    />
  );
};
