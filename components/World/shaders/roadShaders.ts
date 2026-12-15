// Explicitly transform coordinates into world space. Keep instance support for
// reuse, but the runner road itself no longer needs moving pools of geometry.
export const roadVertexShader = /* glsl */ `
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
    // A feature at stage coordinate q appears at z = distance - q, exactly
    // like the coins and hazards. No seams or speed-dependent texture jumps.
    float track = uOffset - vWorldPos.z;
    float depthFade = smoothstep(2.0, 40.0, vViewDepth);
    float strand = sin(vWorldPos.x * 1.4 + sin(track * 0.35) * 0.8) * 0.5 + 0.5;
    float weave = sin(track * 1.18 + vWorldPos.x * 0.45) * 0.5 + 0.5;
    float shoulder = smoothstep(0.31, 0.49, abs(vUv.x - 0.5));
    vec3 col = mix(uColor1, uColor2, 0.22 + strand * 0.14 + weave * 0.10);
    col *= 1.0 - shoulder * 0.28;
    float lane = vUv.x * max(uLanes, 1.0);
    float lineDistance = abs(lane - floor(lane + 0.5));
    float aa = clamp(fwidth(lane), 0.006, 0.11);
    float laneLine = 1.0 - smoothstep(0.014, 0.028 + aa, lineDistance);
    float dashWave = fract(track / 6.4);
    float dash = smoothstep(0.05, 0.14, dashWave) * (1.0 - smoothstep(0.58, 0.70, dashWave));
    float edge = 1.0 - smoothstep(0.0, 0.024, min(vUv.x, 1.0 - vUv.x));
    float warningPhase = fract(track / 11.0);
    float reflectors = smoothstep(0.12, 0.18, warningPhase) * (1.0 - smoothstep(0.27, 0.33, warningPhase));
    float softLine = 1.0 - smoothstep(0.03, 0.11 + aa, lineDistance);
    float laneLight = laneLine * (0.15 + dash * 0.45);
    col = mix(col, uAccent, max(laneLight + softLine * dash * 0.055, edge * (0.28 + 0.28 * reflectors)) * (1.0 - 0.40 * depthFade));
    gl_FragColor = vec4(mix(col, uFogColor, smoothstep(25.0, 100.0, vViewDepth)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
