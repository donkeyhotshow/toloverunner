# WORLD REPAIR REPORT — ToLOVERunner

**Baseline:** `main` at `8f4cf12f9c51236f1f6df29442c6e27fa8c50d72`  
**Branch:** `audit/world-enemies-obstacles`  
**Status:** Initial source audit; no gameplay code changed in this PR.

## Executive summary

The live project direction is a comic-style organic micro-world, not a futuristic robot tunnel. The core architecture already contains dedicated world, player, biological-enemy, obstacle, pickup, outline, VFX, LOD, collision and procedural-generation modules. The primary risk is not a total absence of systems; it is the gap between multiple overlapping/legacy taxonomies and what is actually wired into the live game.

## 1. Implemented in source (not a claim of full runtime validation)

- Organic corridor and track modules: `WorldLevelManager`, `BioInfiniteTrack`, `IntestinalScenery`, `organicCourse`, `trackLayout`, tunnel and biome renderers.
- Main player implementations: `ToonSperm`, `SpermModel3D`, `PlayerController`, pose and animation-state helpers. `ToonSperm` builds a procedural head and continuously updated tapered tail geometry. `SpermModel3D` documents missing external model files and a procedural fallback.
- Biological enemy renderer with instanced worm, bacteria, virus, immune and membrane buckets.
- Four main obstacle render styles (jump, slide, dodge, weak) and road-based shader action cues.
- Coins / genes / temporary power-up visuals.
- Ink outline shader, optional rim, comic VFX and particle systems.
- Seeded procedural generation, authored patterns, chunk conversion and a conservative safe-route checker.
- Dedicated collision and player physics modules.
- LOD and performance-quality modules.

## 2. Confirmed risks / documentation inconsistencies

### P1 — Enemy documentation and runtime taxonomy disagree
`docs/ENEMY_SYSTEM.md` describes a 15-type system and 6 detailed enemies. The current `EnemyTypes.ts` declares multiple biological groups and additional legacy identifiers. The live renderer uses category-level instanced buckets rather than the six named enemy descriptions in the document. Need a traced coverage matrix: enum → config → factory → spawn → renderer → collision.

### P1 — Visual geometry and collision parity is not yet demonstrated
The game has separate renderers and collision logic. Source presence alone cannot prove each visible obstacle's bounding volume matches the collision profile. Add debug collision overlays and test each runtime type, including sliding and jumping clearances.

### P1 — Safe-route verification is intentionally approximate
`patternReachability.ts` explicitly calls itself a conservative lane-occupancy check, not a physics simulation. It checks whether all lanes are blocked in a collision window and whether vertical escape classifications exist. It does not by itself prove time-to-react, jump arc, slide duration, lane-change timing or speed-dependent reachability. Preserve it as a cheap filter, but add a deterministic physics-aware validation layer.

### P2 — Potentially duplicated player implementation
Both `ToonSperm.tsx` and `SpermModel3D.tsx` exist. The latter says external model files are missing and uses a procedural fallback. Determine the live mounted component before spending time polishing a component that is not rendered.

### P2 — Outline coverage is unproven
A custom screen-space inverted-shell outline exists. Confirm which player/enemy/obstacle meshes receive it, especially instanced meshes. Verify thickness, overlap, silhouette stability and cost at mobile DPR. Do not add a second outline pipeline.

### P2 — Asset files may be unused
Enemy and FX PNG files exist under `public/assets`, alongside base/normal textures. Their presence does not establish that active renderers load them. Build a reference/usage map and report unused assets before optimizing or deleting.

### P2 — Procedural content lifecycle needs stress validation
Chunk generation, pooling and culling are present. Long-run tests should inspect object counts, pool reuse, disposal, distant chunk seams and deterministic reproducibility at fixed seeds.

## 3. Implemented but requiring focused tests

- Enemy personality motion and hazard motion.
- Slide knockout / weak-bacteria interaction.
- Instanced enemy and obstacle renderers.
- Outline and rim shader.
- LOD controller/system.
- Pickup placement and safe-lane buffers.
- Pattern/segment conversion and seed-based generation.
- Floating-origin and chunk lifecycle.

## 4. Assets present but integration not yet proven

- `public/assets/enemies/bacteria_1.png`, `bacteria_2.png`, `bacteria_3.png`, `virus_*.png`.
- `public/assets/fx/fx_*.png`.
- `public/textures/muscle_base.png`, `muscle_normal.png`.
- `SpermModel3D` external-model path is not confirmed; source comment states files are missing and fallback geometry is used.

## 5. Not established / not verified

- Exact number of active enemy types in production.
- Exact polygon counts for generated meshes.
- Exact dimensions and color-space settings for every PNG.
- Exact number of active animation states and all transition timings.
- Complete per-type collision-bound parity.
- Full reachability of all possible procedural sequences at maximum speed.
- Visual quality on physical iPhone Safari.
- Measured FPS, GPU time, memory and draw calls on target devices.
- Whether every declared biome is reachable in the public 3 km run.

## 6. Required repair order

1. Build the live wiring map (scene imports and runtime object flow).
2. Build enemy/obstacle coverage matrix across config, spawn, renderer and collision.
3. Add collision-volume debug overlay and per-type parity tests.
4. Extend pattern validation with speed-aware timing / movement reachability.
5. Verify player component selection and animation state transitions.
6. Verify outline coverage and mobile rendering.
7. Audit texture references, dimensions, color spaces and actual memory footprint.
8. Stress-test chunk generation, pooling and long-distance cleanup.
9. Capture repeatable desktop/mobile visual evidence.
10. Update the legacy docs to match verified runtime behavior.

## 7. Acceptance criteria for the repair phase

- Every active gameplay object has a unique documented runtime type and source path.
- Every active enemy maps through configuration/spawn/render/collision without orphaned or contradictory identifiers.
- Every obstacle's rendered bounds and collision bounds are covered by automated tests and debug evidence.
- Every generated pattern has a safe route validated against actual movement timing at its target speed.
- Repeated seeds produce reproducible patterns.
- No visible chunk seams, object leaks or unbounded pool growth in long-run tests.
- Player and enemy silhouettes remain readable with outlines at supported mobile resolutions.
- Desktop Chromium tests pass; physical iPhone Safari is separately tested and reported, not inferred.
- All changes pass CI before merge.

## 8. Scope and evidence limits

This PR adds the initial inventory and repair report only. It does not claim that the entire audit or visual repair is complete. No production deployment or physical-device test is claimed.
