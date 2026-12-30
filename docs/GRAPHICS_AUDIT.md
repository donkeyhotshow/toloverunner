# ToLOVERunner — Graphics audit

Scope: rendering pipeline on `main` (checked after #125). Verification levels used below:
**SOURCE** (read in code), **AUTO** (unit/E2E test), **DESKTOP** (headless Chromium + software GL, screenshots/console),
**IPHONE** (real device — *not performed*).

## 1. Rendering architecture (SOURCE)
Scene → Camera → Geometry → Materials/Shaders → Textures → Lighting → Post-processing → Display

- **Canvas** (`App.tsx`): R3F, `ACESFilmicToneMapping` (exposure 1), `outputColorSpace = SRGB`, `powerPreference: high-performance`,
  `antialias: !coarsePointer`, `dpr` initial `1` (coarse) / `[1,1.5]`; actual ratio is set by `RenderController` from the adaptive quality profile (`core/performance/qualityRenderScale.ts`).
- **Camera**: perspective, `fov 70` base (damped in `CameraController`), `near 0.1`, `far 3000` (depth ratio 30 000, 24-bit depth — no Z-fighting observed).
- **Scene bg/fog**: `Environment.tsx` — `fogExp2` with biome colour, density `max(0.0045, biome) + (speed-30)·1e-4`; scene background = tunnel-haze blend (`blendTowardTunnelHaze`, #121/#123 lineage).
- **Lights**: `Environment.tsx` supplies ambient (2.8), hemisphere (1.4), camera-following point (2.4), directional key (2.2) and fixed back-rim (0.9) lights. Ambient, point and key intensities pulse slightly. No real-time reflections or env maps: highlights are **simulated** (toon gradient, shader rim, halftone).
- **Post-processing**: `PostProcessing.tsx` (Vignette + ChromaticAberration impulse, `multisampling` 0 on coarse/LOW else 4), tone mapping kept explicit.
- **World bending**: `CurvedWorldEffect` / `WorldBendingShader` patch standard materials through `onBeforeCompile` (ShaderMaterials are skipped).
- **Quality**: `PerformanceManager` presets LOW/MEDIUM/HIGH/ULTRA (draw distance 500/1000/2000/3000, texture quality 0.5–1.5, AA flag) with FPS-driven auto downgrade/upgrade and a persisted manual preference (`toloverunner_v2_quality`).

## 2. Shader inventory (SOURCE)
| Shader / patch | File | Output / state |
|---|---|---|
| Parallax tunnel wall | `components/World/ParallaxTunnel.tsx` | ShaderMaterial, BackSide, alpha 1.0 → **opaque**, depthTest on |
| Background tunnel | `components/World/BackgroundTunnel.tsx` | opaque, depthWrite on, `renderOrder -20` |
| Road + walls | `components/World/BioInfiniteTrack.tsx`, `shaders/roadShaders.ts` | ShaderMaterial, fog colour uniform follows `scene.fog` |
| Ink outline shells | `components/World/InkOutline.tsx` | back-face shell, depthWrite false |
| Contact shadow | `components/player/PlayerController.tsx` | transparent, depthWrite false |
| Telegraph cues | `components/World/NewObstaclesRenderer.tsx` | transparent, depthWrite false |
| Plankton / particles / speed lines | `MicroPlankton`, `ParticleSystem`, `SpeedLinesEffect` | transparent, depthWrite false |
| Finish director | `components/World/FinishDirector.tsx` | ShaderMaterial |
| World bend + halftone | `CurvedWorldEffect.tsx`, `WorldBendingShader.ts` | `onBeforeCompile` patch on standard/toon materials |

## 3. Textures (SOURCE)
- Almost everything is procedural (CanvasTexture / DataTexture / shader noise). File textures exist in `public/textures` (`muscle_*`) and `public/assets/enemies/*.png`; loaded via `core/assets/TextureLoader.ts` (sRGB, default anisotropy 4, caching) and `TexturePreloader`.
- Toon gradient (`ToonSperm.tsx`): 7×1 `DataTexture`, no mipmaps, linear filter, `NoColorSpace` — correct for a ramp used as data.
- Not confirmed: which file textures are actually sampled at runtime on the road/tunnel (shaders are procedural). Marked **suspicion — needs runtime texture listing**.

## 4. Findings
| # | Severity | Status | Finding | Evidence |
|---|---|---|---|---|
| F1 | HIGH | **Confirmed, fixed** | `ParallaxTunnel` outputs alpha 1.0 but had `depthWrite:false`; opaque surface did not occlude consistently | SOURCE (`ParallaxTunnel.tsx`), PR #126 included here |
| F2 | MEDIUM | **Confirmed, fixed** | Every coarse-pointer device was hard-capped at pixel ratio 1 regardless of quality or display (3× iPhone ⇒ soft road lines/aliased edges) | SOURCE + AUTO (`qualityRenderScale.test.ts`, `mobile-render-scale.spec.ts`) |
| F3 | LOW | **Confirmed, fixed** | `BiologicEnemiesRenderer` called `toNonIndexed()` on already non-indexed geometry (Three.js warning every load) | DESKTOP console |
| F4 | — | **Confirmed absent** | No shader compile/link errors, no `gl.getError()` ≠ 0, no pageerrors over a 9 s run on desktop 1280×720 and mobile 390×844@2x | DESKTOP (software GL) |
| F5 | LOW | Suspicion | Intro camera shows the hero's back as a flat white halftone disc for ~2 s before the face turn (seen in a user recording) | recording only; design vs. defect undecided |
| F6 | LOW | Suspicion | "GPU stall due to ReadPixels" console message | headless Chromium/screenshot artefact; no `readPixels` in repo |
| F7 | MEDIUM | Not verified | Frame pacing, thermal behaviour, Safari-specific WebGL precision on real iPhone | **IPHONE not performed** |
| F8 | LOW | Not changed | Draw distance presets (500–3000) vs `far 3000`: distance fading is by fog density, objects are not culled before the fog hides them in LOW | SOURCE |

## 5. Performance risks
- F2 raises fill-rate on HIGH/ULTRA mobile profiles (1.25×/1.5× ⇒ up to 1.56×/2.25× pixels). Mitigation: existing FPS-driven downgrade to LOW (1×) and the persisted manual preference. **Not measured on a device.**
- Post-processing multisampling is 0 at LOW and 4 at MEDIUM/HIGH/ULTRA, including coarse-pointer/mobile devices. The mobile fill-rate cost at HIGH/ULTRA remains unmeasured on physical hardware.

## 6. Recommended next steps
1. Real iPhone Safari pass (frame time, thermal, the F2 scale on HIGH).
2. Runtime texture listing (`renderer.info.memory.textures`) to settle section 3.
3. Decide F5 (intro camera) with design.


## 7. Recheck — 2026-12-29

Baseline: `main` at `0c2fc36ea6f7606220ad37688cb1c9f11e8470a3`.

- GitHub Actions run 596: Quality, Unit & Integration, E2E, and Production build all **PASS**.
- Vercel deployment `dpl_6uWSP4CME7yuPeQQCVh1N6v94BYx` is **READY**, target `production`, built from the same commit; alias `toloverunner-delta.vercel.app` is attached.
- The CI artifact contains Chromium screenshots for the 390×844 run, 320px HUD, opening/finish cinematics, and the asset inspector. This is desktop Chromium/software-rendering evidence, not iPhone Safari certification.
- Current source review found no new confirmed shader compile, depth-buffer, outline-shell, or camera defect in the inspected render path. The previously confirmed F1–F3 fixes remain present.
- Eight runtime biome palettes/progression entries exist; dedicated roadside instances in `BiomeDecorRenderer` are currently implemented for only BIO_JUNGLE, VEIN_TUNNEL, and EGG_ZONE. This is a known visual-coverage limitation, not automatically a defect: the remaining five biomes retain their base world scenery and legacy palette, and no approved per-biome prop design exists.
- The old `tests/visual/qa-checklist.spec.ts` was skipped and outside Playwright's configured `tests/e2e` directory. It used obsolete menu selectors and did not contribute to CI; it is removed with its sole fixture in this audit branch.

### Still not verified

- Real iPhone Safari/WebGL, thermal behaviour, sustained frame pacing, battery and GPU memory.
- A screenshot/visual-regression pass for each of the eight runtime biomes.
- Every enemy/obstacle silhouette at gameplay distance and exact render/collision-bound parity.
- Runtime texture residency and long-run object/pool stability.
- Intro-camera back-of-head concern (F5): remains a design question, not a confirmed defect.

Do not mark these items PASS based on the Chromium CI run.
