export type RunnerSwipe = 'left' | 'right' | 'up' | 'down';

/** Small deliberate flicks on phones, without committing an ambiguous diagonal mid-gesture. */
export function resolveRunnerSwipe(dx: number, dy: number, viewportWidth: number, release = false): RunnerSwipe | null {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
    const width = Number.isFinite(viewportWidth) ? viewportWidth : 390;
    const threshold = Math.max(23, Math.min(35, width * .065));
    const x = Math.abs(dx), y = Math.abs(dy);
    const major = Math.max(x, y), minor = Math.min(x, y);
    if (major < threshold || (!release && major < minor * 1.19)) return null;
    return x > y ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
}
