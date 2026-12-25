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
    float fold = 0.5 + 0.5 * cos(track * 1.28 + vUv.y * 0.72);
    vec3 col = mix(uColor1 * 0.66, uColor2, 0.16 + 0.30 * fold + vUv.y * 0.20);
    float panelPhase = fract(track / 18.0);
    float panelSeam = 1.0 - smoothstep(0.012, 0.035, min(panelPhase, 1.0 - panelPhase));
    col = mix(col, uColor1 * 0.48, panelSeam * 0.42);
    float ribWave = abs(sin(vUv.x * 19.0 + sin(track * 0.035) * 0.32));
    float rib = 1.0 - smoothstep(0.055, 0.15, ribWave);
    col = mix(col, uColor1 * 0.52, rib * 0.24);
    col += uColor2 * rib * 0.075;
    float upperRail = smoothstep(0.74, 0.79, vUv.y) * (1.0 - smoothstep(0.83, 0.88, vUv.y));
    float lowerInk = 1.0 - smoothstep(0.035, 0.095, vUv.y);
    col = mix(col, vec3(0.012, 0.007, 0.018), lowerInk * 0.76);
    col = mix(col, uBioCyan, upperRail * 0.48);
    col += uBioCyan * upperRail * (0.08 + fold * 0.06);
    float reflectorPhase = fract(track / 24.0);
    float reflector = (1.0 - smoothstep(0.07, 0.12, reflectorPhase)) * (1.0 - smoothstep(0.34, 0.40, reflectorPhase));
    float edgeBand = smoothstep(0.68, 0.76, vUv.y) * (1.0 - smoothstep(0.90, 0.98, vUv.y));
    col += uColor2 * reflector * edgeBand * 0.28;
    float depthFog = smoothstep(24.0, 96.0, vViewDepth);
    gl_FragColor = vec4(mix(col, uFogColor, depthFog), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
