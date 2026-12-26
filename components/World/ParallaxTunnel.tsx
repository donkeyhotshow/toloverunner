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
  const isCoarsePointer = useMemo(() => matchMedia('(pointer: coarse)').matches, []);

  const tunnelGeometry = useMemo(() => {
    // The tunnel wraps the track without encroaching on the lane geometry.
    const geo = new THREE.CylinderGeometry(13, 13, 310, isCoarsePointer ? 28 : 40, isCoarsePointer ? 72 : 128, true);
    geo.rotateX(Math.PI / 2);
    geo.translate(0, 5, -112);
    return geo;
  }, [isCoarsePointer]);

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
        // Coarse-pointer devices use a cleaner tunnel shader with fewer high-frequency details.
        uDetail: { value: isCoarsePointer ? 0.0 : 1.0 },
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
          float phase = q * 14.0 + 0.25 * sin(vAngle * 2.0 + q * 2.1) + 0.10 * sin(vAngle * 5.0 - q * 3.0);
          float fold = pow(0.5 + 0.5 * cos(phase * 6.28318), 3.0);
          float secondaryFold = pow(0.5 + 0.5 * cos(phase * 2.17 - vAngle * 1.7), 5.0);
          float wave = sin(q * 8.0 - uTime * 1.14 + sin(vAngle * 2.0)) * .14;
          // Two spatial scales keep the tissue readable up close without
          // turning the whole tunnel into a repeating low-frequency tube.
          p.xy -= normalize(vec2(p.x, p.y - 5.0)) * (.62 * fold + .22 * secondaryFold + wave);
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
        uniform float uDetail;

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
          float rib = smoothstep(0.87, 0.97, ribSignal);
          float ribInk = smoothstep(0.76, 0.85, ribSignal) * (1.0 - rib);
          float tissue = 0.5 + 0.5 * cos(vAngle * 3.0 - uv.y * 7.5 + sin(uv.y * 4.0));
          float wallLight = 0.5 + 0.5 * sin(vAngle + 0.45);
          float radialLight = pow(max(0.0, cos(vAngle - 1.5708)), 7.0);
          // Broad temperature changes give the run different neighborhoods
          // without contradicting the palette used for controls and pickups.
          float region = 0.5 + 0.5 * sin(uDistance * .010 - .5);
          vec3 warmTissue = mix(uColorFlesh, uColorFlesh * vec3(1.33,.93,.83), region);
          vec3 baseColor = mix(uColorGroove, warmTissue, tissue * 0.48 + wallLight * 0.34);
          baseColor = mix(baseColor, uColorDeep, (1.0 - wallLight) * 0.24);
          // Soft overhead pools provide landmarks and a sense of scale. They
          // are distance-based, so the pattern remains stable while running.
          float lightPool = radialLight * (0.035 + 0.045 * (0.5 + 0.5 * sin(uv.y * 2.2 - uDistance * 0.006)));
          baseColor += uColorHighlight * lightPool;
          float seam = pow(0.5 + 0.5 * cos(vAngle * 2.0 - 0.32), 7.0);
          float n = hash(floor(uv * vec2(88.0, 130.0)));
          float glints = step(0.993, n) * seam * 0.05;
          float pulse = 0.92 + 0.08 * sin(uTime * 1.2 - uv.y * 12.0);
          baseColor = mix(baseColor, vec3(0.008, 0.005, 0.014), ribInk * 0.42);
          baseColor += uColorHighlight * (rib * (0.058 + wallLight * 0.12) * pulse + glints + uPulse * 0.08);
          // Warm lobes, split inked vessels and printed grain. The art is tied
          // to world distance, so it goes by at the same rate as obstacles.
          float closeDetail = 1.0 - smoothstep(18.0, 60.0, vViewDepth);
          if (uDetail > 0.5) {
            float lobe = sin(vAngle * 9.0 + sin(uv.y * 12.0) * 0.62) * cos(uv.y * 36.0 + cos(vAngle * 4.0));
            baseColor = mix(baseColor, uColorFlesh * 1.14, smoothstep(0.36, 0.82, lobe) * closeDetail * 0.26);
            float vein = abs(sin(vAngle * 3.0 + uv.y * 7.0 + sin(uv.y * 14.0) * 0.56));
            float branch = abs(vein - 0.39 * max(0.0, sin(uv.y * 26.0 + vAngle * 3.0)));
            float veinLine = max(1.0 - smoothstep(0.018, 0.055, vein), (1.0 - smoothstep(0.005, 0.024, branch)) * 0.52);
            baseColor = mix(baseColor, uColorDeep * 0.48, veinLine * closeDetail * 0.32);
            vec2 printGrid = vec2(vUv.x * 236.0, uv.y * 150.0);
            printGrid.x += mod(floor(printGrid.y), 2.0) * 0.5;
            float stipple = 1.0 - smoothstep(0.11, 0.29, length(fract(printGrid) - 0.5));
            float stableInk = (1.0 - smoothstep(0.17, 0.57, length(fwidth(printGrid)))) * closeDetail;
            baseColor = mix(baseColor, uColorGroove * 0.64, stipple * stableInk * (0.10 + 0.28 * ribInk));
            baseColor += uColorHighlight * (1.0 - smoothstep(0.023, 0.05, abs(vein - 0.11))) * closeDetail * rib * 0.027;
            baseColor += uColorHighlight * pow(smoothstep(0.82, 1.0, ribSignal), 3.0) * 0.042;
            float crease = smoothstep(0.05, 0.21, ribSignal) * (1.0 - smoothstep(0.40, 0.73, ribSignal));
            baseColor *= 1.0 - crease * closeDetail * .20;
            // Patchwork tissue on the flanks. Soft boundaries and distance-based
            // filtering keep the print from buzzing on a moving phone viewport.
            vec2 printCell = vec2(vAngle * 2.864789, uv.y * 23.0);
            float row = floor(printCell.y);
            printCell.x += mod(row, 2.0) * .5;
            vec2 pCell = fract(printCell) - .5;
            float cellDist = length(pCell * vec2(1.05, 1.20));
            float cellInk = (smoothstep(.30,.35,cellDist) - smoothstep(.38,.44,cellDist));
            float cellLight = 1.0 - smoothstep(.13,.37,cellDist);
            float flank = pow(abs(cos(vAngle)), 2.5) * (1.0 - smoothstep(0.0,.55,length(fwidth(printCell))));
            baseColor = mix(baseColor, uColorDeep * .65, cellInk * flank * closeDetail * .34);
            baseColor += uColorHighlight * cellLight * flank * closeDetail * .065;
            // Haze is applied AFTER tone mapping (below): the scene background is
            // not tone mapped, so mixing the fog colour in before ACES darkens the
            // far walls and leaves a lighter hard-edged disk at the tunnel mouth.
  
          }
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
  }, [isCoarsePointer]);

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
