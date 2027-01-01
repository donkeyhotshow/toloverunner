# iPhone visual isolation (`?hide=`)

Diagnostic flags for Preview / local DEV only (disabled on production host).

| Query | Hides |
|-------|--------|
| `?hide=shadow` | `RunnerContactShadow` (still mounted; `visible=false`) |
| `?hide=ink` | `RunnerHeadInk` / `RunnerTailInk` |
| `?hide=egg` | `EggMouthDisk` only (mouth group kept) |
| `?hide=cues` | `VirusRoadCue-*` |
| `?hide=shadow,ink,egg` | Combined control |

Record on physical iPhone Safari against the **isolate** Preview URL, not production.
