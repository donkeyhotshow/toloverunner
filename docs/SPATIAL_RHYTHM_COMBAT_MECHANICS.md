# Spatial, Rhythm & Combat Mechanics

This module provides deterministic, allocation-light primitives for future spatial and rhythm content.

## Included primitives
- Support-plane transition timing with reduced-motion roll suppression.
- Bounded flow vectors and reusable-output lateral drift.
- Deterministic OPEN/CLOSING/CLOSED gate timing from runTime and phaseOffset.
- Beat-grid timing independent of render-frame count.
- Per-hazard/per-window graze cooldown.
- Portal preview and selection timing.

## Runtime integration boundary
These are reusable gameplay primitives, not activated mechanics. No authored tunnel, ceiling support surface, flow volume, gate collider, portal branch, rhythm reward, or beacon chain is currently wired to the live game loop. In particular, ceiling/platform contact requires a reviewed support/collision model; camera roll alone is not sufficient.

The helpers do not alter collision profiles, hazard hitboxes, damage, economy, score counters, or finish logic. Callers must own and reuse mutable output buffers and cooldown maps.
