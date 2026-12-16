/**
 * Keep each power-up aura's authored opacity while pulsing it near expiry.
 * The visual warning must not overwrite the material's base opacity.
 */
export function powerupAuraOpacity(baseOpacity: number, remainingSeconds: number, elapsedSeconds: number): number {
  const base = Number.isFinite(baseOpacity) ? Math.max(0, Math.min(1, baseOpacity)) : 0;
  if (!Number.isFinite(remainingSeconds) || remainingSeconds <= 0 || remainingSeconds > 2) return base;
  const elapsed = Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0;
  const pulse = 0.35 + (Math.sin(elapsed * 18) * 0.5 + 0.5) * 0.65;
  return base * pulse;
}
