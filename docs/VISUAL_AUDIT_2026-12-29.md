# ToLOVERunner — visual and dead-code audit

**Date:** 2026-12-29  
**Baseline:** `main` `0c2fc36ea6f7606220ad37688cb1c9f11e8470a3`  
**Audit branch:** `audit/visual-and-dead-code-2026-12-29`

## Result

No new production rendering defect was confirmed in the reviewed source and available Chromium evidence. The audit found one clearly inactive test suite and stale documentation that could mislead future maintenance. No physics, gameplay, renderer, shader, production alias, or deployment settings were changed.

## Verified

- CI run 596: TypeScript, ESLint, Security, Unit, Integration, E2E Playwright, and production build all PASS.
- Vercel production deployment is READY for the same SHA; `toloverunner-delta.vercel.app` is attached to that deployment.
- Chromium evidence exists for mobile portrait 390×844, compact HUD, opening chase, finish cinematic, and the debug asset inspector.
- The previous graphics fixes remain in source: opaque tunnel depth writing, quality-aware mobile pixel ratio, and guarded non-indexed enemy geometry conversion.
- Current `Environment` lighting uses ambient, hemisphere, camera-following point, directional key, and back-rim lights. The previous graphics audit incorrectly described the game path as having only ambient light.
- Post-processing uses 0 MSAA samples at LOW and 4 at MEDIUM/HIGH/ULTRA, including coarse-pointer devices. The earlier “desktop only” note was incorrect.

## Confirmed cleanup

- `tests/visual/qa-checklist.spec.ts` had `describe.skip`, was outside Playwright's configured `tests/e2e` directory, and referenced obsolete menu selectors.
- `tests/visual/setup.ts` was referenced only by that skipped suite.
- Both files are removed from this branch. Active visual checks remain under `tests/e2e`.

## Known limitations — not silently changed

1. **Biome prop coverage:** runtime has eight biome entries; `BiomeDecorRenderer` has dedicated ambient instancing for only BIO_JUNGLE, VEIN_TUNNEL, and EGG_ZONE. Remaining biomes retain base scenery and their existing palettes. Adding props without an approved visual mapping would be speculative.
2. **Biome screenshot coverage:** current CI does not capture a full visual matrix for all eight biomes.
3. **Enemy documentation:** `docs/ENEMY_SYSTEM.md` described a missing `EnemyFactory` and historical spawn model. It is now explicitly marked as a legacy design reference.
4. **Device QA:** physical iPhone Safari, WebGL precision, sustained FPS/frame pacing, heat, battery, and GPU memory are NOT_RUN.
5. **Collision/render parity:** no exhaustive per-enemy/per-obstacle overlay comparison was performed.
6. **Texture residency and long-run cleanup:** not measured in this audit.
7. **Intro-camera concern:** remains an unconfirmed design question; no code change made.

## Change policy

No gameplay/physics semantics changed. No merge, production deployment, or alias modification is performed by this branch. The existing production deployment remains untouched.
