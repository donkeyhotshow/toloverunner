import { roadVertexShader } from './roadShaders';

export const wallVertexShader = roadVertexShader;

export const wallFragmentShader = /* glsl */ `
  uniform float uOffset;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uBioCyan;
  uniform vec3 uFogColor;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vViewDepth;

  void main() {
    float track = uOffset - vWorldPos.z;
    float fold = 0.5 + 0.5 * cos(track * 1.55 + vUv.y * 0.5);
    vec3 col = mix(uColor1 * 0.72, uColor2, 0.18 + 0.37 * fold + vUv.y * 0.18);
    float rim = smoothstep(0.86, 0.96, vUv.y);
    col = mix(col, uBioCyan, (0.15 + fold * 0.15) * rim);
    gl_FragColor = vec4(mix(col, uFogColor, smoothstep(24.0, 96.0, vViewDepth)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
