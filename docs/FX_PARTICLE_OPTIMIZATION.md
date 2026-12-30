# FX particle texture optimization (2026-12-30)

| | Before | After |
|--|--------|-------|
| File | `public/assets/fx/fx_particle.png` | `public/assets/fx/fx_particle.webp` |
| Size | ~2.4 MB (1024×1536 PNG) | ~286 KB (same resolution, WebP q90) |
| Loader | `TextureType.FX_PARTICLE` → `.png` | → `.webp` |

Only this texture is in `CRITICAL_TEXTURES` and loaded at start. Other `fx_*` PNGs remain unused at runtime.

**Visual check (owner):** soft particle edges / alpha gradients on medium quality and iPhone Safari — mark PASS/FAIL. Chromium CI is not a substitute for device soft-edge QA.

**Rollback:** restore PNG path in `TextureLoader.ts` and the PNG asset from git history.
