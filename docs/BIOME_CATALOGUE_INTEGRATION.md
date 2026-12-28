# Biome catalogue integration contract

## Status

Audit of the runtime at `c542199`. This document describes the current compatibility boundary; it does not authorize or implement gameplay migration.

## Runtime ownership today

- `BiomeType` and `constants/world.ts` define the eight live runtime biomes.
- `hooks/useBiomeManager.ts` owns the live progression. It advances through `Object.keys(BIOME_CONFIG)` in declaration order at 500 m distance boundaries. The visual cross-fade duration is separately controlled by `BIOME_TRANSITION_METERS`.
- `components/System/Procedural.ts` uses a hard-coded pattern-affinity table for the current `BiomeType`. It does not read the new catalogue's spawn rules or density.
- `components/World/BiomeDecorRenderer.tsx` has dedicated ambient decoration only for `BIO_JUNGLE`, `VEIN_TUNNEL`, and `EGG_ZONE`.
- `src/biomes/BiomeConfig.ts` defines a separate four-entry catalogue. Its `BIOME_PROGRESSION`, `transitionDistance`, `objectDensity`, `spawnRules`, and `musicTrack` are not wired into the live progression or procedural generator.

## Current palette mapping

| Live runtime biome | Catalogue palette | Current behavior |
|---|---|---|
| `FALLOPIAN_TUBE` | `fallopian_tube` | Explicit visual mapping |
| `BIO_JUNGLE` | — | Retains legacy runtime colors |
| `VEIN_TUNNEL` | `uterine_chamber` | Explicit visual mapping |
| `EGG_ZONE` | — | Retains legacy runtime colors |
| `SPERM_DUCT` | — | Retains legacy runtime colors |
| `OVARY_CORRIDOR` | `ovarian_labyrinth` | Explicit visual mapping |
| `FALLOPIAN_EXPRESS` | `bloodstream_rush` | Explicit visual mapping |
| `IMMUNE_SYSTEM` | — | Retains legacy runtime colors |

The four mappings above are the existing code's deliberate visual bridge, not a claim that the names are biologically or mechanically equivalent. The four unmapped runtime biomes must keep their existing palette until a separately reviewed art decision supplies replacements.

## Why spawn rules cannot be enabled yet

The catalogue currently uses lowercase string identifiers such as `obstacle`, `coin`, `gene_pickup`, and `virus`. These are not a validated one-to-one mapping to the live `ObjectType` enum. The live generator emits authored pattern items, applies biome affinity weights to pattern IDs, and enforces safety spacing/coin clearance. It does not consume `objectDensity` or `spawnRules`.

Blindly applying catalogue probabilities or density would create a second, competing spawn policy and could change hazard frequency, safe-lane guarantees, pattern selection, and deterministic seeded output. The catalogue's `transitionDistance` also conflicts with the live fixed 500 m progression schedule (including a zero-distance final entry), so it must not drive progression until the intended level schedule is specified.

## Safe migration sequence

1. **Compatibility contract (this PR):** export and test the exact visual-only mapping; assert all unmapped legacy biomes continue to use legacy colors. No gameplay behavior changes.
2. **Semantic mapping proposal:** define typed catalogue-to-runtime object mappings, explicitly resolve unsupported object types, and decide whether each catalogue biome replaces, decorates, or coexists with a legacy biome.
3. **Generator design:** decide how catalogue rules interact with authored patterns, safe-lane logic, minimum wave gaps, coin clearance, and seeded determinism. Preserve the current generator as the source of truth until parity tests exist.
4. **Progression design:** approve an explicit ordered runtime schedule and transition distances. Do not use object declaration order as an implicit product decision.
5. **Incremental runtime integration:** add one isolated biome behind tests/flag, compare deterministic output and gameplay invariants, then expand only after review.

## Explicit non-goals

This change does not alter biome order, transition cadence, procedural generation, spawn rates, object density, decorations, music, collision, or production deployment. Physical-device visual QA remains separate from automated tests.
