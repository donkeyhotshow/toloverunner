// Explicitly transform coordinates into world space. Keep instance support for
// reuse, but the runner road itself no longer needs moving pools of geometry.
export const roadVertexShader = /* glsl */ `
  uniform float uCurvature;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vViewDepth;

  void main() {
    vUv = uv;
    vec4 point = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      point = instanceMatrix * point;
    #endif
    vec4 world = modelMatrix * point;
    float curveDistance = world.z - cameraPosition.z;
    world.y -= curveDistance * curveDistance * uCurvature;
    vec4 view = viewMatrix * world;
    vWorldPos = world.xyz;
    vViewDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;

export const roadFragmentShader = /* glsl */ `
  uniform float uOffset;
  uniform float uLanes;
  uniform vec3 uColor1;
  uniform vec3 uColor2;
  uniform vec3 uAccent;
  uniform vec3 uFogColor;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying float vViewDepth;

  void main() {
    float track = uOffset - vWorldPos.z;
    float depthFade = 1.0 - smoothstep(10.0, 70.0, vViewDepth);
    float shoulder = smoothstep(0.30, 0.49, abs(vUv.x - 0.5));
    float panelPhase = fract(track / 18.0);
    float panelShade = smoothstep(0.68, 0.75, panelPhase) * (1.0 - smoothstep(0.94, 0.99, panelPhase));
    float membrane = 0.5 + 0.5 * cos(track * 0.38 + sin(vWorldPos.x * 1.8) * 0.6);

    vec3 ink = vec3(0.006, 0.005, 0.013);
    vec3 col = mix(uColor2, uColor1, 0.42 + panelShade * 0.14 + shoulder * 0.10) * 0.86;
    col = mix(col, uColor2, membrane * 0.10);

    // Low-frequency fibers and capillaries stay anchored to the road surface.
    float fiberWave = abs(sin(vWorldPos.x * 6.0 + sin(track * 0.24) * 1.1));
    float fibers = (1.0 - smoothstep(0.10, 0.25, fiberWave)) * shoulder * depthFade;
    col = mix(col, uColor2 * 1.14, fibers * 0.13);
    float capillary = abs(sin(track * 0.46 + abs(vWorldPos.x) * 2.6 + sin(track * 0.16)));
    col = mix(col, uColor1 * 0.82, (1.0 - smoothstep(0.08, 0.20, capillary)) * shoulder * depthFade * 0.10);

    float lane = vUv.x * max(uLanes, 1.0);
    float lineDistance = abs(lane - floor(lane + 0.5));
    float aa = clamp(fwidth(lane), 0.006, 0.10);
    float laneLine = 1.0 - smoothstep(0.012, 0.028 + aa, lineDistance);
    float dashPhase = fract(track / 7.0);
    float dash = smoothstep(0.05, 0.15, dashPhase) * (1.0 - smoothstep(0.62, 0.74, dashPhase));
    float edge = 1.0 - smoothstep(0.0, 0.024, min(vUv.x, 1.0 - vUv.x));
    float laneInk = 1.0 - smoothstep(0.035, 0.055 + aa, lineDistance);
    col = mix(col, ink, laneInk * (0.30 + dash * 0.30));
    col = mix(col, uAccent, (laneLine * (0.30 + dash * 0.50) + edge * 0.35) * depthFade);

    float fog = smoothstep(28.0, 110.0, vViewDepth);
    gl_FragColor = vec4(mix(col, uFogColor, fog), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
