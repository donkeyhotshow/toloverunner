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
    float depthFade = 1.0 - smoothstep(12.0, 70.0, vViewDepth);

    // Quiet, continuous membrane. Remove decorative engravings, fibers,
    // capillaries, warning reflectors and repeated high-contrast panels.
    float broadShade = 0.5 + 0.5 * sin(track * 0.16 + sin(vWorldPos.x * 0.8) * 0.45);
    vec3 col = mix(uColor1, uColor2, 0.20 + broadShade * 0.12);
    col = mix(col, uColor1 * 0.82, smoothstep(0.34, 0.5, abs(vUv.x - 0.5)) * 0.12);

    // Only lane guides remain. They are thin, subdued and fade into distance.
    float lane = vUv.x * max(uLanes, 1.0);
    float lineDistance = abs(lane - floor(lane + 0.5));
    float aa = clamp(fwidth(lane), 0.006, 0.10);
    float laneLine = 1.0 - smoothstep(0.018, 0.038 + aa, lineDistance);
    float dashPhase = fract(track / 8.0);
    float dash = smoothstep(0.06, 0.16, dashPhase) * (1.0 - smoothstep(0.60, 0.72, dashPhase));
    float guide = laneLine * dash * depthFade;
    col = mix(col, uAccent, guide * 0.24);

    float edgeDistance = min(vUv.x, 1.0 - vUv.x);
    float edgeGuide = 1.0 - smoothstep(0.006, 0.022, edgeDistance);
    col = mix(col, uColor1 * 0.72, edgeGuide * 0.35);

    float fog = smoothstep(28.0, 110.0, vViewDepth);
    gl_FragColor = vec4(mix(col, uFogColor, fog), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
