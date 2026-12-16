# Endless Mode — world events and biome profiles

## Biome-weighted procedural generation

The procedural selector keeps the existing authored pattern library and safe-lane filtering. Biomes now bias selection toward compatible pattern families without excluding the fallback pool. Recent-pattern avoidance is shared across road chunks and authored patterns.

## Dynamic event contract

The game:dynamic-event event is emitted with a deterministic per-run ID, type, duration, intensity, and absolute run distance. Event IDs are derived from the run seed and attempt sequence. Listeners must treat the payload as presentation/gameplay intent and must not spawn hazards without running the passability validator.

Supported event types: speed_boost, coin_rain, obstacle_wave, perfect_zone, combo_multiplier.

Current effects remain intentionally conservative: speed boost activates the existing speed ability; coin rain activates the existing magnet. The other three are published for dedicated listeners and are not represented as fully implemented gameplay modifiers yet.
