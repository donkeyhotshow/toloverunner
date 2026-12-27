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
  const tunnelHazeColor = useMemo(() => new THREE.Color(), []);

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
      // The fragment shader outputs alpha=1.0, so this is an opaque tunnel
      // surface and must participate in depth writes for stable occlusion.
      depthWrite: true,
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
          // Soft, world-anchored folds: broad enough to read as tissue, slow enough to avoid shimmer.
          float phase = q * 5.2 + 0.18 * sin(vAngle * 2.0 + q * 1.4) + 0.08 * sin(vAngle * 4.0 - q * 1.1);
          float fold = pow(0.5 + 0.5 * cos(phase * 6.28318), 2.0);
          float secondaryFold = pow(0.5 + 0.5 * cos(phase * 2.1 - vAngle * 1.4), 3.0);
          float wave = sin(q * 3.4 + sin(vAngle * 1.8)) * 0.055;
          p.xy -= normalize(vec2(p.x, p.y - 5.0)) * (0.28 * fold + 0.10 * secondaryFold + wave);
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
          // Stable tissue shading tied to world distance; avoid high-frequency stipple and glints.
          vec2 uv = vec2(vUv.x, (uDistance - vWorldPos.z) / uPatternLength);
          float wallLight = 0.5 + 0.5 * sin(vAngle + 0.45);
          float radialLight = pow(max(0.0, cos(vAngle - 1.5708)), 5.0);
          float foldPhase = uv.y * 5.2 + 0.18 * sin(vAngle * 2.0 + uv.y * 1.4);
          float foldSignal = 0.5 + 0.5 * cos(foldPhase * 6.28318);
          float foldHighlight = smoothstep(0.82, 0.96, foldSignal);
          float foldShadow = smoothstep(0.48, 0.66, foldSignal) * (1.0 - smoothstep(0.82, 0.96, foldSignal));
          float tissue = 0.5 + 0.5 * cos(vAngle * 2.8 - uv.y * 4.4 + sin(uv.y * 1.6));
          float region = 0.5 + 0.5 * sin(uDistance * 0.006 - 0.5);
          vec3 warmTissue = mix(uColorFlesh, uColorFlesh * vec3(1.12, 0.97, 1.04), region);
          vec3 baseColor = mix(uColorGroove, warmTissue, tissue * 0.48 + wallLight * 0.34);
          baseColor = mix(baseColor, uColorDeep, (1.0 - wallLight) * 0.22);
          baseColor = mix(baseColor, uColorDeep * 0.72, foldShadow * 0.18);

          float pulse = 0.96 + 0.04 * sin(uTime * 0.8 - uv.y * 2.0);
          float lightPool = radialLight * (0.035 + 0.035 * (0.5 + 0.5 * sin(uv.y * 2.2 - uDistance * 0.006)));
          baseColor += uColorHighlight * (lightPool + foldHighlight * 0.045 * pulse + uPulse * radialLight * 0.07);

          // Restrained veins and lobes provide depth without crawling pixel patterns.
          float closeDetail = 1.0 - smoothstep(20.0, 76.0, vViewDepth);
          float lobe = sin(vAngle * 5.0 + sin(uv.y * 6.0) * 0.45) * cos(uv.y * 14.0 + cos(vAngle * 2.0) * 0.4);
          baseColor = mix(baseColor, uColorFlesh * 1.12, smoothstep(0.38, 0.82, lobe) * closeDetail * 0.16);
          float vein = abs(sin(vAngle * 2.2 + uv.y * 4.8 + sin(uv.y * 2.6) * 0.4));
          float veinLine = 1.0 - smoothstep(0.05, 0.15, vein);
          baseColor = mix(baseColor, uColorDeep * 0.58, veinLine * closeDetail * 0.18);

          float haze = smoothstep(112.0, 260.0, vViewDepth);
          float depthContrast = 1.0 - smoothstep(12.0, 118.0, vViewDepth);
          baseColor *= 0.98 + depthContrast * 0.02;
          // A restrained moving pulse is reserved for meaningful gameplay
          // feedback; it never changes collision or world timing.
          baseColor += uColorHighlight * uPulse * radialLight * 0.12;
          gl_FragColor = vec4(baseColor, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(uColorFog, 1.0)).rgb, haze);
        }
      `,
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
    const grooveColor = material.uniforms.uColorGroove?.value as THREE.Color | undefined;
    if (fogColor && material.uniforms.uColorFog && grooveColor) {
      // Keep the biome's global fog/background palette intact; blend only the tunnel's far haze.
      tunnelHazeColor.copy(fogColor).lerp(grooveColor, 0.78);
      (material.uniforms.uColorFog.value as THREE.Color).copy(tunnelHazeColor);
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
