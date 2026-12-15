export type RunnerPhase = 'run' | 'jump' | 'fall';

export function getRunnerPhase(grounded: boolean, verticalSpeed: number): RunnerPhase {
  return grounded ? 'run' : verticalSpeed >= 0 ? 'jump' : 'fall';
}

// Stretch is deliberately modest: the silhouette stays recognizable at 30 fps,
// and a player can distinguish a fall from a slide with peripheral vision.
export function runnerScaleY(phase: RunnerPhase, slide: boolean, dash: boolean, landing: number) {
  if (slide) return 0.54;
  if (dash) return 0.76;
  if (phase === 'jump') return 1.18;
  if (phase === 'fall') return 0.94;
  return 1 - Math.max(0, Math.min(1, landing)) * 0.31;
}

export function shadowOpacity(height: number) {
  return 0.46 / (1 + 0.86 * Math.max(0, height));
}
