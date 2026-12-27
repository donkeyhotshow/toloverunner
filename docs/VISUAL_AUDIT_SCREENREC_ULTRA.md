# Visual audit pass — ScreenRecording Ultra (pre–iPhone Safari)

Branch: `fix/visual-audit-screenrec-ultra`  
Scope: graphics only (no physics / hitboxes / economy / UI layout).

## Final locked values

| Parameter | Value | Notes |
|-----------|-------|-------|
| `fogColor` / scene background | `#3a253c` | Kept (softer plum horizon) |
| `InkOutline` default `inkColor` | `#21122E` | Darker than fog for contrast on mobile |
| Pickup outline pixels | Coin/Gene `1.05`, powerups `1.15` | Was `2.3` |
| Outline distance falloff | `mix(0.52, 0.22, smoothstep(6, 48, -z))` | |
| Outline near presence | `smoothstep(0.22, 0.55, width)` | Replaces hard `width < 0.35` cull |
| Coin `emissiveIntensity` | `0.20` | Range 0.18–0.22; was 0.12 / briefly 0.28 |
| Aura `depthWrite` | `false` on all powerup aura materials | |
| Aura `renderOrder` | group `6`, meshes `7` | Above body, no depth fight with tail |
| Camera startup blend | **0.65 s** (pos + quat) | After «НА СТАРТ!» |

## Zero-GC notes (`useFrame`)

- `InkOutline.useFrame`: only mutates existing `uSize` Vector2 uniforms; no `new THREE.*`.
- Shell geometry shared from parent mesh; materials disposed in `useLayoutEffect` cleanup.
- Aura materials are static JSX; no per-frame allocations.

## NOT_RUN

- Real iPhone Safari / GPU capture
- Vercel production deploy (explicitly not requested)
