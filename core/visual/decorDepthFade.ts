import { smoothstepTransition } from './biomeTransition';

/**
 * Fade ambient scenery in across the far edge of the draw range.
 * worldZ is camera-relative: negative values are ahead of the runner.
 */
export function getDecorDepthFade(worldZ: number, drawDistance: number, fadeRange = 30): number {
    if (!Number.isFinite(worldZ) || !Number.isFinite(drawDistance) || drawDistance <= 0) return 0;
    if (!Number.isFinite(fadeRange) || fadeRange <= 0) return worldZ <= 0 ? 1 : 0;

    const depth = Math.max(0, -worldZ);
    return smoothstepTransition((drawDistance - depth) / fadeRange);
}
