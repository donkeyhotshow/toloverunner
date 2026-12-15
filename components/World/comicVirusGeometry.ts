import { BufferGeometry, CapsuleGeometry, ConeGeometry, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VirusStyle } from './organicCourse';

/** Four printable colors, one batched mesh per archetype. Geometry is normalized to its collision bounds. */
export function createComicVirus(kind: VirusStyle): BufferGeometry {
    const layers: BufferGeometry[][] = [[], [], [], []];
    const sphere = (layer: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
        layers[layer]!.push(new SphereGeometry(1, 12, 8).scale(sx, sy, sz).translate(x, y, z));
    const rod = (layer: number, x: number, y: number, z: number, radius: number, length: number, angle = 0, depth = 1) =>
        layers[layer]!.push(new CapsuleGeometry(radius, length, 4, 8).scale(1, 1, depth).rotateZ(angle).translate(x, y, z));
    const eye = (x: number, y: number, z: number, w: number, h: number, gaze = 0) => {
        sphere(2, x, y, z, w, h, .064);
        sphere(3, x + gaze, y - h * .16, z + .053, w * .41, h * .54, .025);
    };

    if (kind === 'jump') {
        // Squat crown-shaped virus: spines point upward, front edge stays low.
        sphere(0, 0, -.12, 0, .47, .34, .38);
        for (let i = 0; i < 7; i++) {
            const angle = (i - 3) * .39;
            const x = -Math.sin(angle) * .44;
            const y = -.06 + Math.cos(angle) * .32;
            layers[1]!.push(new ConeGeometry(.080, i % 2 ? .27 : .33, 7).rotateZ(angle).translate(x, y, .035));
        }
        for (const sign of [-1, 1]) {
            sphere(1, sign * .31, -.19, .29, .07, .040, .028);
            eye(sign * .13, -.06, .348, .113, .093, -sign * .032);
            rod(3, sign * .15, .015, .405, .020, .15, sign * 1.19, .58);
        }
        sphere(3, 0, -.221, .363, .088, .039, .04);
    } else if (kind === 'slide') {
        // Long floating ciliate: a bright rim and dangling hairs make the gap legible.
        rod(0, 0, .065, 0, .29, .63, Math.PI / 2, 1.08);
        rod(1, 0, .176, .244, .074, .65, Math.PI / 2, .63);
        for (let i = 0; i < 7; i++) {
            const x = (i - 3) * .139;
            const length = i % 2 ? .148 : .11;
            rod(i % 2 ? 1 : 0, x, -.227, .03, .034, length, (i - 3) * -.115, 1.4);
            sphere(1, x - .017, .306, -.055, .042, .039, .07);
        }
        eye(-.17, .065, .293, .082, .111, .022);
        eye(.17, .05, .293, .096, .104, -.021);
        sphere(3, .014, -.09, .299, .066, .044, .039);
    } else if (kind === 'dodge') {
        // Linked rods form a tall, visibly rigid barricade, not a hop target.
        for (const [index, y] of [-.34, -.12, .10, .32].entries()) {
            const x = index % 2 ? .047 : -.047;
            rod(0, x, y, 0, .141, .52, Math.PI / 2 + (index % 2 ? .14 : -.14), 2.25);
            for (const dx of [-.27, .27]) sphere(1, x + dx, y + .027, .14, .096, .049, .16);
        }
        rod(1, -.23, .443, 0, .04, .14, .42);
        rod(1, .23, .463, 0, .04, .13, -.43);
        eye(-.15, .245, .279, .096, .082, .018);
        eye(.15, .255, .279, .096, .081, -.023);
        rod(3, 0, .12, .299, .026, .16, Math.PI / 2, .57);
    } else {
        // A tiny budding yeast cell: soft round body, two little buds, no spikes.
        sphere(0, -.08, -.05, 0, .41, .39, .36);
        sphere(1, .30, .14, .064, .17, .18, .22);
        sphere(1, -.34, .20, -.04, .125, .15, .19);
        sphere(1, -.25, .048, .313, .10, .057, .032);
        eye(-.15, .045, .33, .093, .105, -.006);
        eye(.066, .08, .33, .08, .095, .027);
        layers[3]!.push(new TorusGeometry(.073, .023, 6, 10, Math.PI).rotateZ(Math.PI).translate(-.04, -.092, .353));
        sphere(2, .025, -.125, .376, .032, .036, .017);
    }

    const merged = layers.map(parts => {
        const layer = mergeGeometries(parts);
        parts.forEach(part => part.dispose());
        return layer;
    });
    const geometry = mergeGeometries(merged, true);
    merged.forEach(layer => layer.dispose());
    geometry.center();
    const bounds = geometry.boundingBox!;
    geometry.scale(1 / (bounds.max.x - bounds.min.x), 1 / (bounds.max.y - bounds.min.y), 1 / (bounds.max.z - bounds.min.z));
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
}
