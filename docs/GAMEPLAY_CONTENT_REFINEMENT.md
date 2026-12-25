# Gameplay & Content Refinement — change log

Base: `main` @ 2657fc6. Branch: `feat/gameplay-content-refinement`.

## Removed / retired from default HUD
- Separate full-width **combo card** (`ComicRightPanel` in the strip grid) during runs.
- Competing visual hierarchy between combo and score.

## Merged
- **Combo + multiplier** into the score paper (`strip-score-meta`).

## Improved
- Pattern sequencer recovery: higher chance of rest in EXTREME; forced easy-rest every 4th segment.
- `SEG-X03` immune wave staggered so a weave path exists.
- Static **safe-route** checker + unit tests for all `LEVEL_PATTERNS`.

## Added
- `core/level-generation/patternReachability.ts`
- `tests/core/level-generation/patternReachability.test.ts`
- `docs/GAMEPLAY_REWARDS.md` (no double-count rules)

## Explicitly not in this pass
- New power-up types
- Full second visual biome (architecture exists in `src/biomes`, not wired)
- Physics / hitbox / economy / finale changes
- Save-format changes
