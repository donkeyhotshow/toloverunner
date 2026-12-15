import React, { useMemo, useRef, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../../store';
import { GameStatus } from '../../types';

/**
 * ParallaxTunnel — Cartoon intestine tunnel with UV-scroll (no mesh movement)
 */

const PATTERN_LENGTH = 200.0;

export const ParallaxTunnel: React.FC<{ distanceRef: MutableRefObject<number> }> = ({ distanceRef }) => {
  const tunnelRef = useRef<THREE.Mesh>(null);
  const visualTimeRef = useRef(0);

  const tunnelGeometry = useMemo(() => {
    // 20 radial segments = smooth round intestine tube
    const geo = new THREE.CylinderGeometry(13, 13, 1500, 24, 1, true);
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 5, -520);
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
        // Intestine flesh colors
        uColorFlesh:  { value: new THREE.Color('#E8906A') }, // warm flesh pink
        uColorDeep:   { value: new THREE.Color('#B54050') }, // deep dark pink/maroon
        uColorHighlight: { value: new THREE.Color('#F5C4A8') }, // light highlight
        uColorGroove: { value: new THREE.Color('#7A1A2A') }, // dark groove between folds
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
          vec4 world = modelMatrix * vec4(position, 1.0);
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
        uniform float uPatternLength;

        varying vec2 vUv;
        varying float vAngle;
        varying vec3 vWorldPos;
        varying float vViewDepth;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
        }

        void main() {
          // UV scroll — tunnel moves toward viewer
          vec2 uv = vec2(vUv.x, (uDistance - vWorldPos.z) / uPatternLength);

          // ── INTESTINAL SEGMENTS ──
          // Strong horizontal ring folds — the hallmark of intestines
          float foldFreq = 12.0; // number of folds visible along the tube
          float fv = mod(uv.y * foldFreq, 1.0);

          // Each fold: smooth bulge (peak = 1 in center, 0 at groove edges)
          float foldBulge = sin(fv * 3.14159); // 0→1→0 per fold
          float foldBulge2 = pow(foldBulge, 1.5); // sharpen peaks
          float groove = 1.0 - smoothstep(0.0, 0.12, fv) * (1.0 - smoothstep(0.88, 1.0, fv)); // dark edges

          // ── CROSS-SECTION SHADING (rounded tube feel) ──
          // Top of tube is lighter (ceiling lit), bottom darker (floor shadow)
          // vAngle goes 0→2π around the tube
          // uv.x = 0..1 corresponds to angle 0..2π
          float cosA = cos(vAngle);
          float topLight = cosA * 0.5 + 0.5; // 1 at top, 0 at bottom

          // ── COLOR MIXING ──
          // Groove between folds = very dark maroon
          // Peak of fold = bright flesh with highlight
          vec3 baseColor = mix(uColorGroove, uColorFlesh, foldBulge2);

          // Add highlight on the topmost part of each fold peak
          float highlight = foldBulge2 * topLight;
          baseColor = mix(baseColor, uColorHighlight, highlight * 0.45);

          // Darker at the bottom
          baseColor = mix(baseColor, uColorDeep * 0.6, (1.0 - topLight) * 0.5);

          // ── ORGANIC MICRO VARIATION ──
          // Subtle noise to break up uniformity (cartoon style: keep it small)
          float n = hash(uv * vec2(8.0, 30.0) + uTime * 0.05) * 0.06;
          baseColor += n * uColorHighlight * 0.3;

          // ── DEPTH FADE ──
          // Darker toward the far end to suggest depth
          float depthFade = 1.0 - smoothstep(12.0, 180.0, vViewDepth) * 0.82;
          baseColor *= depthFade;

          // ── PERISTALSIS PULSE ──
          // Very subtle pulsing, like intestinal motion
          float pulse = sin(uTime * 1.5 - uv.y * 20.0) * 0.03 + 0.97;
          baseColor *= pulse;

          // ── VITALITY PULSE (from game state) ──
          baseColor += uColorHighlight * uPulse * 0.08;

          gl_FragColor = vec4(baseColor, 1.0);
        }
      `,
    });
  }, []);

  useFrame((_, delta) => {
    const material = tunnelRef.current?.material as THREE.ShaderMaterial;
    if (!material?.uniforms) return;
    if (useStore.getState().status === GameStatus.PLAYING) visualTimeRef.current += Math.min(delta, 0.05);
    if (material.uniforms.uTime) material.uniforms.uTime.value = visualTimeRef.current;
    if (material.uniforms.uDistance) material.uniforms.uDistance.value = distanceRef.current;

    if (material.uniforms.uPulse) {
      material.uniforms.uPulse.value = useStore.getState().vitalityPulse || 0;
    }
  });

  return (
    <mesh
      ref={tunnelRef}
      geometry={tunnelGeometry}
      material={tunnelMaterial}
      position={[0, 0, 0]}
      frustumCulled={false}
      matrixAutoUpdate={false}
    />
  );
};
