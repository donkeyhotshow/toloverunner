import { BufferGeometry, CapsuleGeometry, ConeGeometry, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VirusStyle } from './organicCourse';

/** Four printable colors, one batched mesh per archetype. Geometry is normalized to its collision bounds. */
export function createComicVirus(kind: VirusStyle): BufferGeometry {
    const layers: BufferGeometry[][] = [[], [], [], []];
    const sphere = (layer: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
        layers[layer]!.push(new SphereGeometry(1, 16, 10).scale(sx, sy, sz).translate(x, y, z));
    const rod = (layer: number, x: number, y: number, z: number, radius: number, length: number, angle = 0, depth = 1) =>
        layers[layer]!.push(new CapsuleGeometry(radius, length, 4, 8).scale(1, 1, depth).rotateZ(angle).translate(x, y, z));
    const eye = (x: number, y: number, z: number, w: number, h: number, gaze = 0) => {
        sphere(2, x, y, z, w, h, .064);
        sphere(3, x + gaze, y - h * .16, z + .053, w * .41, h * .54, .025);
    };

    if (kind === 'jump') {
        // A viral colony: four capsid cones erupt out of one low,
        // pill-shaped membrane. The tips still say “jump” at a glance.
        rod(0, 0, -.35, -.02, .155, .71, Math.PI / 2, 2.03);
        rod(1, .012, -.25, .247, .047, .69, Math.PI / 2, .90);
        for (const [i, x] of [-.36, -.12, .12, .36].entries()) {
            const h = i === 1 || i === 2 ? .74 : .58;
            layers[1]!.push(new ConeGeometry(.137, h, 8).translate(x, -.235 + h / 2, -.075));
            sphere(0, x, -.21, -.075, .14, .059, .16);
            sphere(2, x - .028, -.016, .051, .016, .10, .018);
        }
        eye(-.25, -.345, .276, .084, .074, .033);
        eye(.21, -.343, .268, .072, .063, -.023);
        sphere(3, 0, -.391, .308, .083, .040, .022);
        for (const x of [-.44, .41]) sphere(1, x, -.39, .223, .041, .034, .045);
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
        sphere(3, .014, -.099, .299, .091, .062, .039);
        sphere(1, .038, -.123, .329, .049, .023, .017);
        rod(3, -.163, .203, .248, .015, .12, 1.88, .70);
        rod(3, .185, .171, .272, .015, .12, 1.45, .70);
        for (const [idx, x] of [-.43,-.31,.32,.44].entries()) {
            sphere(1, x, -.01 + .025 * (idx % 2), .24, .064, .034, .07);
            sphere(2, x, .023 + .025 * (idx % 2), .295, .02, .013, .018);
        }
    } else if (kind === 'dodge') {
        // Neutrophil bouncer: a solid membrane and lobes rebuild the tall wall
        // as a character. The body intentionally has no gaps to jump through.
        rod(0, 0, .012, -.078, .29, .56, 0, 1.05);
        for (const [index, y] of [-.377, -.16, .098, .342].entries()) {
            const x = index % 2 ? .028 : -.028;
            rod(0, x, y, -.008, .142, .53, Math.PI / 2 + (index % 2 ? .09 : -.12), 1.93);
            for (const dx of [-.289, .289]) sphere(1, x + dx, y + .014, .099, .095, .060, .12);
        }
        // Three connected lobes suggest a segmented nucleus in the cytoplasm.
        rod(1, 0, -.217, .233, .039, .29, Math.PI / 2 -.27, 1.3);
        sphere(1, -.166, -.272, .242, .123, .095, .074);
        sphere(1, -.013, -.213, .247, .108, .086, .081);
        sphere(1, .135, -.159, .247, .114, .083, .081);
        for (const [x,y] of [[-.22,-.325], [.21,-.32], [-.13,-.069], [.24,-.038], [.25,.042], [.013,-.342]] as const) {
            sphere(2, x, y, .254, .018, .013, .016);
        }
        // Heavy lids and a single tooth: not malicious, just doing his shift.
        eye(-.147, .245, .272, .105, .072, .024);
        eye(.152, .240, .275, .092, .062, -.030);
        rod(3, -.145, .294, .295, .020, .17, 1.82, .69);
        rod(3, .156, .286, .300, .019, .14, 1.35, .69);
        sphere(3, .045, .105, .279, .125, .054, .039);
        sphere(2, -.003, .128, .313, .031, .023, .014);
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
        sphere(1, .19, -.04, .323, .079, .043, .027);
        sphere(1, -.21, -.023, .351, .075, .038, .027);
        for (const [x, y, z] of [[-.29,-.15,.292],[.19,-.10,.276],[.32,.164,.268]] as const) {
            sphere(1, x, y, z, .062, .034, .026);
            sphere(2, x - .015, y + .01, z + .025, .015, .010, .009);
        }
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
