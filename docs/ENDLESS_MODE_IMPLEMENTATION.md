# Endless Mode implementation notes

This change set is split into five logical patch groups on branch feat/endless-mode-complete.

## Patch 1 — Run modes and world continuity

- Adds CLASSIC_3KM and keeps ENDLESS as an actual unbounded mode.
- Main menu exposes separate 3 km and Endless entry points.
- Victory is distance-gated only in CLASSIC_3KM.
- Finish landmark is hidden in Endless.
- HUD progress becomes a rolling 1 km milestone in Endless and retains total distance.
- Floating-origin rebases now shift the chunk refill cursor and preserve absolute procedural distance.
- Classic and Endless run records are stored independently. Existing aggregate best distance is no longer clamped to 3 km.

## Patch 2 — Difficulty and fair generation

- Difficulty uses a continuous exponential distance curve rather than stopping at 1.4–5 km.
- Pattern selection avoids the last eight selected pattern IDs.
- Physics passability constants are synchronized with the live runner speed and jump configuration.
- Three INSANE all-lane action patterns are authored. They require the same readable jump/slide action across lanes rather than permitting a simple lane-switch bypass.
- The existing SafeCourse filter remains enabled for non-INSANE patterns.

## Patch 3 — Biomes and events

- Biomes bias pattern-family selection without removing the fallback library.
- Dynamic events use a run-seed-derived sequence rather than Math.random().
- Events are published through the typed game:dynamic-event event contract.
- Speed boost and coin rain continue to use existing gameplay actions. Obstacle wave, perfect zone, and combo multiplier are published for dedicated listeners but do not yet have dedicated gameplay modifiers.

## Patch 4 — Meta progression

- Adds ten multi-level upgrades with increasing costs and a separate local save key.
- Shop UI exposes the upgrades and their levels/costs.
- Implemented effects: shield duration, magnet duration, Nitro duration/power, score multiplier, powerup spawn chance, Gene bonus, perfect timing window, extra heart, and Gene magnet radius.
- Adds deterministic daily challenges for distance, Genes, slide knockouts, and combo milestones.
- Adds persistent achievements for distance, combo, Genes, and slide knockouts. Unlocks award Genes.

## Patch 5 — Long-run QA

- Adds bounded run diagnostics (128 samples) with seed, distance, score, speed, active-object count, FPS, and end reason.
- Adds unit coverage for mode finish rules, independent records, difficulty, pattern spacing, objectives, achievements, and diagnostics.
- Adds a procedural stress test that exercises chunk generation and floating-origin rebases across a simulated 100 km.

## Validation still required

Run the repository CI on this branch and fix any reported type, lint, unit, or build failures before merging. The 100 km test is a deterministic generator stress test, not a 100 km browser session. Real-device iPhone Safari testing, long-duration GPU memory profiling, and the remaining three dynamic-event gameplay modifiers are still release follow-ups.
