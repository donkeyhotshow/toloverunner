# Endless Mode — world events and biome profiles

## Biome-weighted procedural generation

The procedural selector keeps the existing authored pattern library and safe-lane filtering. Biomes now bias selection toward compatible pattern families without excluding the fallback pool. Recent-pattern avoidance is shared across road chunks and authored patterns.

## Dynamic event contract

The game:dynamic-event event is emitted with a deterministic per-run ID, type, duration, intensity, and absolute run distance. Event IDs are derived from the run seed and attempt sequence. Listeners must treat the payload as presentation/gameplay intent and must not spawn hazards without running the passability validator.

Supported event types: speed_boost, coin_rain, obstacle_wave, perfect_zone, combo_multiplier.

Gameplay effects: speed boost activates the existing speed ability; coin rain activates the existing magnet; obstacle wave biases newly generated procedural chunks toward harder (but still safe-lane-filtered) patterns for a distance window; perfect zone guarantees the perfect-pickup bonus for its active duration; combo multiplier applies a temporary score multiplier to pickups, grazes, direct score awards and distance score. Timers use the deterministic game clock and reset at the start of each run.
