# Кандидаты в мёртвый код (knip, 2026-12-29)

Это **инвентарь**: `knip` видит только статические импорты, а часть файлов — незавершённые или отключённые фичи. Ничего из списка ниже не удалено в этом PR. Перед удалением каждого пункта нужен отдельный PR с проверкой потребителей (динамические импорты, реестры, тесты, docs).

Удалено в этом PR (доказано): `public/assets/fonts/fredoka-one.woff2` — 15-байтовая заглушка (`<binary data>`), не валидный шрифт, ссылок нет (`git grep`), попадала в PWA-прекеш по маске `woff2`.

| Группа | Файлы | Почему не удалено |
|---|---|---|
| Legacy-врагов | `core/enemies/EnemyTypes.ts`, `ProceduralGeometry.ts` | Нет импортёров; на них ссылается план Bioverse. См. баннер в `docs/ENEMY_SYSTEM.md` |
| Level-generation | `core/level-generation/{DifficultyProgression,LevelSeedSystem,ObstacleSequences,PassageTypes,PhysicsPassability,RouteMarker,index}.ts` | Часть служит задачам reachability/биомов — решать вместе с Bioverse |
| Системы | `components/System/{ErrorHandler,GameSystems}.ts*`, `core/{index,update}.ts`, `core/physics/interfaces.ts`, `core/world/types.ts` | Каркас/барреловые файлы; удалять отдельным небольшим PR |
| Ввод | `core/input/GestureManager.ts` | Экспортируется из `core/index.ts` |
| Зависимости | `@sentry/react` (в `.env.example` есть SENTRY-переменные), `ts-node` (требуется `docs/RUNBOOK_DEPLOY.md`) | Документированы как нужные |
| Ассеты | `public/assets/enemies/{bacteria_2,bacteria_3,virus_boss,virus_special}.png`, `public/assets/fx/{fx_explosion,fx_lightning,fx_shield,fx_speed}.png`, `public/textures/muscle_*.png`, `public/videos/demo.mp4` (~10.5 MB) | Нет runtime-потребителей (есть только реестр `TextureLoader` и `scripts/copy-textures.js`), но удалять ассеты без решения владельца нельзя; `muscle_*` исключены из PWA-прекеша |

## Удалено позже (0 ссылок по имени файла в коде/тестах/конфигах, tsc/ESLint/vitest 406/build ок)

`components/UI/{GrazeFeedback}.tsx`, `HUD/{ComboDisplay,JumpPopup,PerfectTimingIndicator}.tsx`, `core/effects/MobileParticleSystem.ts`, `core/assets/TextureOptimizer.ts`, `utils/{deviceDetect,eventListenerManager,memoryManager,performanceOptimizer,textureAtlas,worldStyle}.ts`. Тесты `CurveHelper.test.ts` и `laneUtils.test.ts` перенесены в `tests/` (раньше не запускались).

## Stabilization backlog status (2026-12-29)

| Item | Status |
|------|--------|
| Stray `*.test.*` / `*.spec.*` outside `tests/` | Cleared on main after #148; CI guard added on hygiene branch |
| Shader `customProgramCacheKey` with `onBeforeCompile` | Unit guard + `WorldBendingShader` sets key when enabled |
| Real iPhone Safari / FPS / thermal (V6–V8, MSAA on MEDIUM, coin chips) | **NOT_RUN** — requires user device capture; Chromium CI is not a substitute |
| Branch protection on `main` (admin enforce, no bypass) | **BLOCKED_BY_PROXY** if GitHub UI cannot be configured from this agent |
| Draft #145 biome visual matrix E2E | Owner diagnosis only (see `docs/PR145_BIOME_MATRIX_DIAGNOSIS.md`); branch not edited by hygiene work |
| Dead-code asset/module deletion groups | **Blocked** pending explicit per-group owner confirmation |
| `stash@{0}` drop | **Blocked** pending explicit owner confirmation that content is on main |
