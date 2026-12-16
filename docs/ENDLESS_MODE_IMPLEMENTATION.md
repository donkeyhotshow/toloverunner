# Endless Mode implementation notes

## Patch 1 — Infinite world continuity

- Uses the existing CLASSIC_3KM / ENDLESS mode split already present on main.
- Prevents the chunk refill cursor and procedural difficulty distance from becoming inconsistent after Floating Origin resets.
- Tracks absolute procedural distance while scene coordinates remain local.
- Endless HUD progress wraps at each 1 km milestone while the displayed distance remains cumulative.

## Patch 2 — Difficulty and fair generation

- Replaces fixed 1.4–5 km difficulty caps with an exponential distance curve.
- Avoids the last eight selected pattern IDs.
- Biases pattern families by biome without removing fallback candidates.
- Adds three authored all-lane INSANE patterns using readable jump/slide sequences.
- Synchronizes passability speed and jump constants with the live runner configuration.

## Patch 3 — World events

- Dynamic event selection is seeded from the current run seed and attempt sequence.
- Typed game:dynamic-event payloads expose event type, duration, intensity, ID and distance.
- Existing speed-boost and coin-rain event effects remain connected to existing actions.
- Obstacle wave temporarily biases future procedural chunks toward harder safe-lane-filtered patterns; perfect zone guarantees the perfect pickup bonus; combo multiplier temporarily scales score-producing actions. All timed modifiers use the deterministic game clock and reset between runs.

## Patch 4 — Meta progression

- Adds ten multi-level upgrades with separate versioned local storage.
- Shop exposes costs, levels and upgrade actions.
- Effects are wired to shield/magnet/Nitro duration, Nitro power, score multiplier, powerup spawn chance, Gene bonus, perfect timing, extra heart and Gene magnet radius.
- Daily challenges track distance, Genes, slide knockouts and combo milestones, with Gene rewards.
- Achievements persist lifetime distance, combo, Gene and slide-knockout milestones, with Gene rewards.

## Patch 5 — Long-run QA

- Stores bounded run diagnostics (128 samples) with seed, distance, score, speed, active-object count, FPS and end reason.
- Includes focused tests for difficulty, pattern history/rebasing, upgrades, daily challenges, achievements and diagnostics.
- Includes a deterministic 100 km procedural chunk/origin-rebase stress test.

## Release gates

The 100 km test validates the procedural generator and floating-origin coordinate continuity; it is not a 100 km browser session. CI must pass type-check, lint, unit/integration tests, E2E and production build. Real-device iPhone Safari testing and dedicated gameplay modifiers for the three event-contract-only types remain required before release.
