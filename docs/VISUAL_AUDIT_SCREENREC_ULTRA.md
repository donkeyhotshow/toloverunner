# Visual audit pass — ScreenRecording Ultra (00:00–00:50)

Branch: `fix/visual-audit-screenrec-ultra`  
Scope: graphics only (no physics / hitboxes / economy / controls).

| Priority | Fix |
|----------|-----|
| P0 pickups | Distance-dependent InkOutline width + cull when too thin; pickup pixels 1.05–1.15; plum ink `#3A2438` |
| P0 auras | Removed inverted-hull on magnet/nitro rings; lower opacity; slight camera-facing tilt |
| P0 camera start | Startup orbit 0.50s → **0.65s** (position + quaternion) |
| P1 jump framing | `chaseFraming` cameraLift / aimLift increased |
| P1 shadow | Steeper `shadowOpacity(height)` falloff |
| P1 fog | Scene/tunnel fog `#29182c` → `#3a253c`, fogNear 52 / far 265 |
| P1 enemies | Outline ink `#3A2438` |
| P2 décor | Vein/egg prop scale band widened toward 0.8–1.25 |
| P2 coins | Higher gold emissiveIntensity (0.12 → 0.28) |

NOT_RUN: real iPhone Safari GPU / Ultra preset device capture of this branch.
