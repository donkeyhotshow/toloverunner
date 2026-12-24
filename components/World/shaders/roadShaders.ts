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
    float shoulder = smoothstep(0.31, 0.49, abs(vUv.x - 0.5));
    float panel = fract(track / 8.0);
    float panelShade = smoothstep(0.63, 0.67, panel) * (1.0 - smoothstep(0.95, 0.98, panel));
    vec3 ink = vec3(0.006, 0.005, 0.013);
    vec3 col = mix(uColor2, uColor1, 0.42 + panelShade * 0.23 + shoulder * 0.16);
    float membrane = 0.5 + 0.5 * cos(track * 1.45 + sin(vWorldPos.x * 2.7) * 1.1);
    col = mix(col, uColor2, membrane * 0.10);
    // Fine fibers only beside the lanes; no false warnings or noisy center.
    float fiberWave = abs(sin(vWorldPos.x * 21.0 + sin(track * 0.7) * 2.5));
    float fibers = (1.0 - smoothstep(0.07, 0.23, fiberWave)) * (1.0 - smoothstep(10.0, 27.0, vViewDepth));
    col = mix(col, uColor2 * 1.25, fibers * shoulder * 0.20);
    // Halftone in the gutters only; keep the middle of the track visually quiet.
    vec2 grid = vec2(vWorldPos.x, track) * vec2(12.0, 9.0);
    float dotEdge = length(fract(grid) - 0.5);
    float dots = (1.0 - smoothstep(0.15, 0.28, dotEdge)) * (1.0 - smoothstep(12.0, 30.0, vViewDepth));
    col = mix(col, ink, dots * shoulder * 0.40);
    // Repeating bio-organic floor engraving, anchored to world distance.
    vec2 motif = vec2(vWorldPos.x * 1.15, track * 0.34);
    vec2 cell = fract(motif + 0.5) - 0.5;
    float arcRadius = length(vec2(cell.x * 0.72, cell.y));
    float arcBand = 1.0 - smoothstep(0.018, 0.042, abs(arcRadius - 0.31));
    float spine = 1.0 - smoothstep(0.012, 0.032, abs(cell.x));
    float crossTick = 1.0 - smoothstep(0.012, 0.03, abs(cell.y));
    float motifFade = (1.0 - smoothstep(18.0, 52.0, vViewDepth)) * (1.0 - shoulder * 0.72);
    col = mix(col, ink, arcBand * motifFade * 0.17);
    col = mix(col, uAccent, spine * crossTick * motifFade * 0.12);
    // Irregular substrate just outside the running lines. The center stays
    // quiet, so a gold pickup or a hazard shadow remains a readable signal.
    float shoulderFlow = sin(track * .73 + abs(vWorldPos.x) * 2.0) * sin(track * .21 - vWorldPos.x * 4.0);
    float capillary = abs(sin(track * .84 + abs(vWorldPos.x) * 7.0 + sin(track * .23)));
    float edgeTissue = shoulder * (1.0 - smoothstep(15.0, 43.0, vViewDepth));
    col = mix(col, uColor1 * .8, smoothstep(.1, .8, shoulderFlow) * edgeTissue * .28);
    col = mix(col, uColor2 * 1.20, (1.0 - smoothstep(.025, .15, capillary)) * edgeTissue * .18);
    float lane = vUv.x * max(uLanes, 1.0);
    float lineDistance = abs(lane - floor(lane + 0.5));
    float aa = clamp(fwidth(lane), 0.006, 0.11);
    float laneLine = 1.0 - smoothstep(0.010, 0.024 + aa, lineDistance);
    float dashWave = fract(track / 6.4);
    float dash = smoothstep(0.05, 0.14, dashWave) * (1.0 - smoothstep(0.58, 0.70, dashWave));
    float edge = 1.0 - smoothstep(0.0, 0.024, min(vUv.x, 1.0 - vUv.x));
    float warningPhase = fract(track / 11.0);
    float reflectors = smoothstep(0.12, 0.18, warningPhase) * (1.0 - smoothstep(0.27, 0.33, warningPhase));
    float softLine = 1.0 - smoothstep(0.03, 0.11 + aa, lineDistance);
    float laneLight = laneLine * (0.26 + dash * 0.58);
    float laneInk = 1.0 - smoothstep(0.031, 0.046 + aa, lineDistance);
    float edgeInk = 1.0 - smoothstep(0.017, 0.043, min(vUv.x, 1.0 - vUv.x));
    col = mix(col, ink, max(laneInk * (0.36 + dash * 0.58), edgeInk * 0.94));
    col = mix(col, uAccent, max(laneLight + softLine * dash * 0.085, edge * (0.50 + 0.28 * reflectors)) * (1.0 - 0.32 * depthFade));
    gl_FragColor = vec4(mix(col, uFogColor, smoothstep(25.0, 100.0, vViewDepth)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
