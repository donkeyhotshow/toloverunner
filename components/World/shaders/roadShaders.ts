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
    vec3 col = mix(uColor1, uColor2, 0.14 + strand * 0.22 + weave * 0.14);
    float lane = vUv.x * max(uLanes, 1.0);
    float lineDistance = abs(lane - floor(lane + 0.5));
    float aa = clamp(fwidth(lane), 0.006, 0.11);
    float laneLine = 1.0 - smoothstep(0.014, 0.028 + aa, lineDistance);
    float dashWave = fract(track / 6.4);
    float dash = smoothstep(0.05, 0.14, dashWave) * (1.0 - smoothstep(0.58, 0.70, dashWave));
    float edge = 1.0 - smoothstep(0.0, 0.024, min(vUv.x, 1.0 - vUv.x));
    col = mix(col, uAccent, max(laneLine * (0.15 + dash * 0.48), edge * 0.56) * (1.0 - 0.35 * depthFade));
    gl_FragColor = vec4(mix(col, uFogColor, smoothstep(25.0, 100.0, vViewDepth)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
