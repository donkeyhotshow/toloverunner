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
    // The tunnel wraps the track without encroaching on the lane geometry.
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
        // Inked terracotta folds and lilac shadows: a stylized living wall.
        uColorFlesh:  { value: new THREE.Color('#853B5A') },
        uColorDeep:   { value: new THREE.Color('#471E47') },
        uColorHighlight: { value: new THREE.Color('#E78981') },
        uColorGroove: { value: new THREE.Color('#37132D') },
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

          // Curved ribs and dim veins read as depth instead of flashing bands.
          float foldPhase = uv.y * 14.0 + 0.25 * sin(vAngle * 2.0 + uv.y * 2.1) + 0.10 * sin(vAngle * 5.0 - uv.y * 3.0);
          float ribSignal = 0.5 + 0.5 * cos(foldPhase * 6.28318);
          float rib = smoothstep(0.58, 0.84, ribSignal);
          float ribInk = smoothstep(0.43, 0.55, ribSignal) * (1.0 - rib);
          float tissue = 0.5 + 0.5 * cos(vAngle * 3.0 - uv.y * 7.5 + sin(uv.y * 4.0));
          float wallLight = 0.5 + 0.5 * sin(vAngle + 0.45);
          vec3 baseColor = mix(uColorGroove, uColorFlesh, tissue * 0.48 + wallLight * 0.24);
          baseColor = mix(baseColor, uColorDeep, (1.0 - wallLight) * 0.24);
          float seam = pow(0.5 + 0.5 * cos(vAngle * 2.0 - 0.32), 7.0);
          float n = hash(floor(uv * vec2(88.0, 130.0)));
          float glints = step(0.988, n) * seam * 0.16;
          float pulse = 0.92 + 0.08 * sin(uTime * 1.2 - uv.y * 12.0);
          baseColor = mix(baseColor, vec3(0.008, 0.005, 0.014), ribInk * 0.68);
          baseColor += uColorHighlight * (rib * (0.10 + wallLight * 0.25) * pulse + glints + uPulse * 0.08);
          float vein = abs(sin(vAngle * 3.0 + uv.y * 7.0 + sin(uv.y * 14.0) * 0.56));
          float veinLine = (1.0 - smoothstep(0.019, 0.050, vein)) * (1.0 - smoothstep(24.0, 75.0, vViewDepth));
          baseColor = mix(baseColor, uColorDeep * 0.62, veinLine * 0.43);
          baseColor += uColorHighlight * pow(smoothstep(0.82, 1.0, ribSignal), 3.0) * 0.095;
          float haze = smoothstep(18.0, 125.0, vViewDepth);
          baseColor = mix(baseColor, uColorGroove * 0.58, haze * 0.78);
          gl_FragColor = vec4(baseColor, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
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
