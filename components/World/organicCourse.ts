/** Art scale only. The egg is not part of the collision system or win condition. */
export const EGG_MIN_DISTANCE = 81;
export const EGG_START_DISTANCE = 98;
export const EGG_HEIGHT = 4.0;

export function distantEggZ(runDistance: number): number {
  const progress = Number.isFinite(runDistance) ? Math.max(0, runDistance) : 0;
  return -(EGG_MIN_DISTANCE + (EGG_START_DISTANCE - EGG_MIN_DISTANCE) * Math.exp(-progress / 570));
}

export const VIRUS_STYLES = {
  jump: { color: '#FF7963', accent: '#FFC98D', width: 1.3, height: 1 },
  slide: { color: '#56D4AD', accent: '#B1F5C7', width: 1.55, height: 0.62 },
  dodge: { color: '#AD79E8', accent: '#E5ADF6', width: 1.4, height: 3.15 },
} as const;

export type VirusStyle = keyof typeof VIRUS_STYLES;
