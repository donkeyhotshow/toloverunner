# Diagnosis: PR #145 `biome-visual-matrix.spec.ts` E2E failure

**Scope:** analysis only — this document does not change the #145 branch.

## Observed CI

- Quality / Unit+Integration: **PASS**
- E2E: **FAIL** (job exit 1; Production build skipped as downstream)
- New file under test: `tests/e2e/biome-visual-matrix.spec.ts`

## How live biome switches actually work

`hooks/useBiomeManager.ts` → `useBiomeTransition()` (mounted from `Environment.tsx`):

1. Every R3F frame, if `floor(distance / 500)` advances vs `lastTriggerDistance`, call `triggerTransition(nextBiome)`.
2. Biome cycle order is `Object.keys(BIOME_CONFIG)` (eight keys, same set as the test’s `EXPECTED_BIOMES`).
3. `store.biome` is **not** updated on trigger. It updates only when the palette transition finishes:
   - progress advances by `delta * speed / BIOME_TRANSITION_METERS` (135 m).
   - only then: `useStore.setState({ biome: targetBiomeRef.current })`.

## Why the new test is fragile

```ts
store.setState({ status: 'COUNTDOWN', speed: 30 });
// later
store.setState({ distance: nextDistance, speed: 50000 });
await page.waitForFunction(
  (previousBiome) => store.getState().biome !== previousBiome,
  previous,
  { timeout: 8000 },
);
```

Failure modes:

1. **Store field vs transition timing** — jumping `distance` only schedules a transition; `biome` lags until speed×delta covers 135 m. High `speed: 50000` usually finishes in one frame *if* `useFrame` runs.
2. **Depends on R3F `useFrame`** — if the canvas is not in `frameloop: "always"` or Environment is unmounted, distance changes never trigger transitions → **timeout 8s** → E2E FAIL.
3. **No direct assertion path** — the test does not call `triggerTransition` or set `biome` itself; it only mutates distance/speed.
4. **Chromium ≠ device** — even a green matrix is not iPhone evidence (`NOT_RUN` for device).

## Recommended fix (for #145 owner, not applied here)

Prefer one of:

- **A.** After each distance step, wait for `biome` **or** poll a test hook that exposes `targetBiome` / transition progress; or  
- **B.** Explicitly `store.setState({ biome: next })` for screenshot-only coverage (documents visual palette, not distance scheduling); or  
- **C.** Drive real gameplay distance with `PLAYING` status and a long timeout, asserting order of biomes without instant teleports.

Also assert Environment is mounted and `window.__TOLOVERUNNER_STORE__` is defined before the loop (`VITE_VQA_EXPOSE_STORE=1` already set in CI build).

## Status for hygiene report

| Check | Result |
|-------|--------|
| Root cause identified without editing #145 | **PASS** |
| #145 branch modified | **NOT_RUN** (forbidden) |
| Fix landed | **NOT_RUN** (owner of #145) |
