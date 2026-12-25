# Spatial, Rhythm & Combat Mechanics — implementation boundary

Branch: `feat/spatial-rhythm-combat-mechanics`
Base: `main` at `2657fc688b1c3401c10df10121dd4100675b8caa`

## Existing systems found
- The game already has a fixed-timestep physics stabilizer and a renderer/game-loop callback registry.
- `PlayerPhysics.config.groundY` exists, but the active support plane is not a first-class runtime state. Ceiling running therefore cannot be implemented by camera roll alone.
- `HitStopManager` currently freezes every `player:hit` for 80 ms at scale 0.0. This is not a nitro/shield ram mechanic and is not reduced-motion aware.
- `player:graze` and a graze HUD component already exist. The current event does not carry a hazard ID or authored window, so exact per-(hazardId, window) deduplication cannot be wired without changing the collision event contract.
- Dynamic gate phases, portal branch generation and platform/support collision are not currently represented in the runtime object model.

## Implemented in this branch
Pure deterministic primitives in `core/gameplay/spatialCombatMechanics.ts`:
- support-plane transition curve and reduced-motion roll suppression;
- bounded flow vector and allocation-free drift output;
- deterministic OPEN/CLOSING/CLOSED gate phase from runTime + phaseOffset;
- beat-grid timing from runTime;
- per-hazard/per-window graze cooldown helper;
- portal lead-in/selection window.

The helpers allocate no Three.js objects and do not modify the physics or collision contract. Callers can reuse output objects and Maps.

## Not yet integrated into live gameplay
These helpers are not wired to a live support-plane transition, flow field, gate hazard, portal branch, rhythm reward, ram/destruction, or beacon chain. Those require additional runtime state, authored content, UI/render integration and, for ceiling/platform/gate contact, a reviewed extension to player support/collision handling.

## Invariants
No edits to `components/World/hooks/useGamePhysics.ts`, `core/physics/runnerHazards.ts`, `core/physics/CollisionSystem.ts`, economy, score counters, damage rules or finish/last-250m logic.
No merge, rebase, force-push, or production deployment.
