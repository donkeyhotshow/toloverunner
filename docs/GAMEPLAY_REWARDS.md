# ToLoveRunner — reward model (runner)

Single source of truth for *when points are awarded* during a classic/endless run.

| Source | Points | Multipliers applied |
|--------|--------|---------------------|
| Coin collect | base `points` (default 5) + perfect bonus (0 / 50) | `floor(combo/5)+1` × event multiplier |
| Graze | 50 | event multiplier only |
| Combat kill / milestones | via `incrementCombo` path | combat multiplier `1 + floor(combo/10)*0.5` |

## Combo (runner)

- Increases on coin collect and graze.
- Resets on damage / explicit `resetCombo`.
- HUD: shown **inside** the score card when `combo >= 2` (not a competing panel).
- `multiplier` in the score card is the runner multiplier from the coin path.

## Event multiplier

- `comboEventTimer` / `comboEventMultiplier` — temporary overlay from dynamic events.
- Applied on coin and graze; expires with the timer.

## Power-ups (no new types in this pass)

| Power-up | Role |
|----------|------|
| Shield | Survive one hit |
| Magnet | Pull coins |
| Speed boost | Temporary speed |
| Dash / Nitro | Burst + brief i-frames window (30s CD / ~5.5s) |

Do **not** double-call `addScore` and `collectCoin` for the same pickup.
