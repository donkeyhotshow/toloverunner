/** Duration and easing shared by biome palette transitions. */
export const BIOME_TRANSITION_SECONDS = 3.2;

export function smoothstepTransition(progress: number): number {
    const t = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
    return t * t * (3 - 2 * t);
}
