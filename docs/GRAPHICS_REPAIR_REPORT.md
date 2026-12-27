# Graphics repair report

Branch `fix/graphics-audit-pass`. Audit: `docs/GRAPHICS_AUDIT.md`. Verification levels: SOURCE VERIFIED / AUTOMATED TEST PASSED / DESKTOP VISUAL VERIFIED / IPHONE SAFARI VERIFIED.

## 1–2. Original defects and confirmed root causes
| Defect | Root cause | Status |
|---|---|---|
| Opaque tunnel did not write depth | `ParallaxTunnel` ShaderMaterial: alpha 1.0 but `depthWrite:false` (from PR #126) | fixed |
| Soft/aliased image on phones | `getQualityPixelRatio` returned 1 for every coarse pointer, ignoring quality and display density | fixed |
| Three.js warning on load | `toNonIndexed()` on already non-indexed geometry in `BiologicEnemiesRenderer` | fixed |
| Shader compile/link errors, GL errors | none found | confirmed absent (desktop software GL) |

## 3. Files changed
`components/World/ParallaxTunnel.tsx`, `components/World/BiologicEnemiesRenderer.tsx`, `core/performance/qualityRenderScale.ts`,
`tests/core/performance/qualityRenderScale.test.ts`, `tests/core/visual/graphicsRenderState.test.ts`, `tests/e2e/mobile-render-scale.spec.ts`, `docs/*`.

## 4–8. Corrections by area
- **Shaders / transparency / depth**: tunnel is opaque and now writes depth. Other transparent materials audited: all have `depthWrite:false` appropriately (particles, cues, shadow, outline shells).
- **Textures**: no change; ramp texture colour space is correct; runtime texture usage not enumerated (listed as open item).
- **Visibility**: no change; fog/background already consistent after #121. Chunk/draw-distance policy documented only.
- **Lighting**: no change; highlights are simulated (toon ramp/halftone), not reflections.

## 9. Mobile-specific change
Pixel ratio on coarse-pointer devices now follows quality: LOW/MEDIUM 1×, HIGH 1.25×, ULTRA 1.5× (never below 1×, never above device ratio). The existing FPS-driven downgrade returns to 1×.

## 10. Performance measurements
None. Software GL in CI/headless is not representative. Expected cost on HIGH mobile: up to 1.56× fill-rate.

## 11. Verification per fix
| Fix | Level |
|---|---|
| Tunnel depthWrite | SOURCE VERIFIED, AUTOMATED TEST PASSED (`graphicsRenderState.test.ts`), DESKTOP VISUAL VERIFIED (screenshots unchanged) |
| Mobile pixel ratio | SOURCE VERIFIED, AUTOMATED TEST PASSED (unit + `mobile-render-scale.spec.ts` at 3× DPR), **not** IPHONE |
| toNonIndexed warning | SOURCE VERIFIED, AUTOMATED TEST PASSED (source assertion), DESKTOP (warning gone from console diagnostics list) |

Local runs: `tsc`, ESLint (changed files), vitest 370 tests, `build:prod`, Playwright runner-render / mobile-hud-active-layout / hazard-readability / stability-budget / mobile-render-scale (7 passed).

## 12. Not executed
Real iPhone Safari; frame-time/thermal measurements; WebKit project in Playwright; texture-memory listing; full visual-regression suite for the 14 scenes requested (only the existing E2E screenshots/assertions were used).

## 13. Remaining risks
Fill-rate on HIGH mobile (unmeasured); intro hero-back disc (suspicion F5); Safari-specific precision issues unknown.

## 14–15. PR / deployment
See the PR description; Vercel preview not yet verified at the time of writing.
