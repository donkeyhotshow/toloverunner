# WORLD ASSET INVENTORY — ToLOVERunner

**Audit baseline:** `main` at `8f4cf12f9c51236f1f6df29442c6e27fa8c50d72`  
**Scope:** repository tree and source-level inspection. This is not a runtime or physical-device visual certification.

## 1. Confirmed art direction

The active documented direction is a stylized comic / organic micro-world: a fictional intestinal corridor, warm coral folds, plum shadows, thin veins, villi and capillaries. The track surface is visually organic but physically flat; three lanes are marked by double edges and warm dashed lines. The protagonist is a white sperm-cell character with a trailing animated tail. This is explicitly a fantasy interpretation, not an anatomical diagram.

Primary design source: `docs/COMIC_ORGANIC_STYLE.md`.

## 2. Asset and implementation inventory

| Category | Confirmed source paths | What source inspection establishes | Audit status |
|---|---|---|---|
| Main player | `components/player/ToonSperm.tsx`, `PlayerController.tsx`, `SpermTail.tsx`, `runnerAnimationState.ts`, `runnerPose.ts`, `comicRunnerPose.ts`, `runnerOpening.ts` | Procedural toon head, face elements, dynamically updated tapered tail geometry, run/jump/slide pose inputs and player controller integration. | Source located; full animation-state and runtime review pending. |
| Alternate player model | `components/player/SpermModel3D.tsx` | Procedural sphere/group model constants, tail segments, LOD-related constants. Source itself labels external model files as missing and uses a procedural fallback. | Confirmed fallback; must determine whether this component is still mounted in the live scene. |
| World / track | `components/World/WorldLevelManager.tsx`, `BioInfiniteTrack.tsx`, `Environment.tsx`, `BackgroundTunnel.tsx`, `ParallaxTunnel.tsx`, `IntestinalScenery.tsx`, `intestinalScenery.ts`, `organicCourse.ts`, `trackLayout.ts` | Organic corridor, track and world composition are implemented in code. | Source located; runtime visual verification pending. |
| Biome decoration | `BiomeDecorRenderer.tsx`, `DNABackground.tsx`, `core/visual/biomeTransition.ts`, `src/biomes/*`, `hooks/useBiomeManager.ts` | Dedicated decoration renderer and biome configuration / palette / transition modules exist. | Integration and actual biome variety need runtime confirmation. |
| Biological enemies | `BiologicEnemiesRenderer.tsx`, `core/enemies/EnemyTypes.ts`, `core/enemies/ProceduralGeometry.ts`, `core/visual/enemyPersonality.ts` | Live renderer uses instanced meshes for worm, bacteria, virus, immune and membrane categories; source includes distinct geometry/material/color and personality motion helpers. | Source located; enum/config/factory-to-renderer mapping needs reconciliation. |
| Main obstacles | `NewObstaclesRenderer.tsx`, `VirusObstacle.tsx`, `comicVirusGeometry.ts`, `organicCourse.ts`, `WorldLevelManager.tsx` | Separate instanced render paths for jump, slide, dodge and weak-bacteria obstacle styles; road action cues are shader-rendered. | Source located; collision-to-renderer parity needs exhaustive verification. |
| Pickups | `InstancedLevelObjects.tsx`, `comicPickups.ts`, `genePickup.ts`, `powerupAura.ts` | Instanced level objects and dedicated pickup / gene / power-up visual modules exist. README documents coins, genes, shield, magnet and speed boost. | Source located; exact runtime types and pickup coverage need tests. |
| Combat / interactions | `components/Gameplay/Combat/useCombatSystem.ts`, `components/World/SlideKnockoutEffect.tsx`, `core/visual/hazardMotion.ts`, `core/visual/biologicalEncounters.ts` | Combat hook, slide-knockout effect and hazard/enemy motion modules exist. | Full gameplay mapping pending. |
| Collision / physics | `core/physics/CollisionSystem.ts`, `PlayerPhysicsLogic.ts`, `runnerHazards.ts`, `slideKnockout.ts`, `components/World/hooks/useGamePhysics.ts` | Dedicated collision and player-physics code exists; collision checks include continuous sweep logic. | Source located; visual bounds vs collision bounds require per-type validation. |
| Procedural generation | `components/System/Procedural.ts`, `PatternDefinitions.ts`, `LevelSegmentChunks.ts`, `SafeCourse.ts`, `core/level-generation/LevelPatternLibrary.ts`, `ObstacleSequences.ts`, `PatternCatalog.ts`, `PatternChainLibrary.ts`, `patternReachability.ts` | Seeded RNG, authored pattern definitions, segment-to-runtime mapping, safe-route filter and reachability check exist. | Source located; reachability helper is explicitly a conservative lane-occupancy check, not full physics simulation. |
| Chunk lifecycle | `components/World/hooks/useChunkSystem.ts`, `components/System/LevelSegmentChunks.ts`, `components/System/Procedural.ts`, `components/World/WorldLevelManager.tsx`, `components/World/SharedPool.ts` | Chunk generation, pooled game objects and world manager integration exist. | Source located; long-run lifecycle and memory behavior need runtime profiling. |
| Outline / comic ink | `components/World/InkOutline.tsx`, `components/System/OutlinesShim.tsx`, `components/World/shaders/inkTexture.ts` | Custom inverted-shell, screen-space outline shader exists; optional sticker rim supported. | Source located; inspect which meshes actually receive it and verify instanced paths. |
| VFX | `components/Effects/ComicVFX.tsx`, `ComicPopupSystem.tsx`, `components/World/ParticleSystem.tsx`, `SpeedLinesEffect.tsx`, `SlideKnockoutEffect.tsx` | Multiple comic effect systems and particle modules exist. | Source located; trigger coverage and mobile budgets pending. |
| LOD / performance | `components/World/LODController.tsx`, `LODSystem.tsx`, `core/performance/biomeDecorBudget.ts`, `infrastructure/performance/PerformanceManager` | LOD and quality/performance controls exist. | Need verify per-asset LOD transitions and actual device measurements. |
| Textures / image assets | `public/assets/enemies/*.png`, `public/assets/fx/*.png`, `public/textures/muscle_base.png`, `muscle_normal.png`, `core/assets/TextureLoader.ts`, `TextureOptimizer.ts`, `components/System/TexturePreloader.tsx`, `useTexture.ts` | PNG enemy and FX assets plus muscle base/normal textures are present. | File presence does not prove live use. Dimensions, color space, compression and references remain to be audited. |

## 3. Enemy taxonomy: confirmed vs not confirmed

`core/enemies/EnemyTypes.ts` contains biological groups (helminths, prokaryotes, pathogens, immune defenders and membrane structures) plus legacy/technical types. It is not equivalent to proof that every enum value is spawned or rendered.

The live `BiologicEnemiesRenderer` source exposes instanced render buckets for worms, bacteria, viruses, immune cells, membranes, eyes and pupils. The separate `NewObstaclesRenderer` handles four obstacle styles: jump, slide, dodge and weak.

`docs/ENEMY_SYSTEM.md` is not a reliable implementation inventory by itself: it describes a 15-type configuration and says 6/15 are detailed, while the current enum source includes additional biological and legacy identifiers. Reconcile documentation against actual factory configuration, spawn selection, renderer switches and runtime traces before claiming a supported enemy count.

## 4. Confirmed obstacle semantics

The release README and comic style document establish four tutorial silhouettes:
- Low orange/yellow spiked barrier — jump.
- Mint hanging ciliate / slide gate — slide underneath.
- Tall purple bacillus wall — change lane.
- Small yellow budding yeast cell — slide-knockout for +50 points or avoid.

The game also documents coins, genes and temporary shield, magnet and speed power-ups. These semantics are the baseline; additional enum values must not be presented as active gameplay without spawn/render/collision evidence.

## 5. Geometry / polygon / texture metadata

The repository tree exposes code-generated geometry and PNG assets, but this source-level pass did not decode every binary texture or calculate every generated geometry's triangle count. Do not invent polygon counts, texture dimensions, rig bone counts or animation clip counts. These require programmatic asset inspection or runtime instrumentation.

Notable source observation: `SpermModel3D.tsx` contains a comment that external model files are missing and a procedural mesh fallback is used. Confirm whether this older component is active or superseded by `ToonSperm.tsx` before replacing anything.

## 6. Validation status

- Repository source and tree inspection: completed for the paths listed above.
- Full call graph / asset reference audit: incomplete.
- Browser visual inspection of every enemy and obstacle: not performed.
- Physical iPhone Safari verification: not performed.
- Per-asset polygon, texture-dimension and memory measurements: not performed.
- Seed sweep of generated levels and collision-bound visual overlays: not performed.

## 7. Next audit actions

1. Trace live imports from the application scene to player, enemy, obstacle, pickup and world renderers.
2. Reconcile EnemyType / EnemyConfig / factory / spawn / renderer / collision type coverage.
3. Generate an asset report from actual geometry and texture objects at runtime.
4. Add deterministic seeded tests for all authored patterns and generated pattern transitions.
5. Add a debug view that overlays each collision volume on its rendered object.
6. Capture repeatable gameplay screenshots at near, middle and far distance on desktop and mobile.
7. Update old documentation only after implementation evidence is collected.
