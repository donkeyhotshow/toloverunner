import { BufferGeometry, CapsuleGeometry, ConeGeometry, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VirusStyle } from './organicCourse';

/**
 * Four printable colors, one batched mesh per archetype.
 * X/Z are centered; Y is bottom-pivoted so the road/clearance edge is exact.
 */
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
        // Red jump virus: a squat, continuous ground-planted dome.
        // Its wide membrane seals the road edge; spikes project upward and outward.
        sphere(0, 0, .205, -.015, .49, .205, .34);
        rod(0, 0, .105, -.015, .17, .66, Math.PI / 2, 1.7);
        for (const [index, x] of [-.39, -.22, 0, .22, .39].entries()) {
            const height = index === 1 || index === 2 || index === 3 ? .46 : .34;
            const baseY = .23 - Math.abs(x) * .12;
            layers[1]!.push(new ConeGeometry(index === 2 ? .105 : .09, height, 7)
                .translate(x, baseY + height * .5, -.045));
            sphere(0, x, baseY, -.045, .09, .055, .10);
        }
        // Heavy angled brows and low-set eyes make the ground barrier look hostile.
        eye(-.19, .205, .286, .075, .052, .025);
        eye(.18, .205, .286, .075, .052, -.025);
        rod(3, -.19, .274, .31, .018, .14, 1.78, .65);
        rod(3, .18, .274, .31, .018, .14, 1.36, .65);
        sphere(3, 0, .12, .326, .07, .028, .018);
    } else if (kind === 'slide') {
        // Blue slide phage: a raised capsid carried by exactly two separated legs.
        // The central negative space is deliberately left empty for the runner.
        rod(0, 0, .79, 0, .20, .52, Math.PI / 2, .92);
        sphere(0, 0, .82, .015, .34, .17, .29);
        // Two long supports at the outer edges; no center strut or dangling fringe.
        rod(1, -.405, .365, -.015, .055, .67, 0, 1.12);
        rod(1, .405, .365, -.015, .055, .67, 0, 1.12);
        sphere(1, -.405, .045, -.015, .072, .065, .075);
        sphere(1, .405, .045, -.015, .072, .065, .075);
        // Calm forward-facing eyes sit on the elevated head.
        eye(-.145, .805, .276, .070, .082, .012);
        eye(.145, .805, .276, .070, .082, -.012);
        sphere(3, 0, .695, .302, .075, .028, .018);
        // Small lateral capsid plates reinforce the vertical arch silhouette.
        sphere(1, -.285, .84, .11, .075, .105, .12);
        sphere(1, .285, .84, .11, .075, .105, .12);
    } else if (kind === 'dodge') {
        // Neutrophil bouncer: a solid membrane and lobes rebuild the tall wall.
        rod(0, 0, .51, -.078, .29, .56, 0, 1.05);
        for (const [index, y] of [.14, .39, .64, .88].entries()) {
            const x = index % 2 ? .028 : -.028;
            rod(0, x, y, -.008, .142, .53, Math.PI / 2 + (index % 2 ? .09 : -.12), 1.93);
            for (const dx of [-.289, .289]) sphere(1, x + dx, y + .014, .099, .095, .060, .12);
        }
        rod(1, 0, .30, .233, .039, .29, Math.PI / 2 -.27, 1.3);
        sphere(1, -.166, .245, .242, .123, .095, .074);
        sphere(1, -.013, .304, .247, .108, .086, .081);
        sphere(1, .135, .359, .247, .114, .083, .081);
        for (const [x,y] of [[-.22,.18], [.21,.19], [-.13,.43], [.24,.46], [.25,.54], [.013,.16]] as const) {
            sphere(2, x, y, .254, .018, .013, .016);
        }
        eye(-.147, .73, .272, .105, .072, .024);
        eye(.152, .725, .275, .092, .062, -.030);
        rod(3, -.145, .779, .295, .020, .17, 1.82, .69);
        rod(3, .156, .771, .300, .019, .14, 1.35, .69);
        sphere(3, .045, .59, .279, .125, .054, .039);
    } else {
        // A tiny budding yeast cell: soft round body, two little buds, no spikes.
        sphere(0, -.08, .45, 0, .41, .39, .36);
        sphere(1, .30, .64, .064, .17, .18, .22);
        sphere(1, -.34, .70, -.04, .125, .15, .19);
        sphere(1, -.25, .498, .313, .10, .057, .032);
        eye(-.15, .495, .33, .093, .105, -.006);
        eye(.066, .53, .33, .08, .095, .027);
        layers[3]!.push(new TorusGeometry(.073, .023, 6, 10, Math.PI).rotateZ(Math.PI).translate(-.04, .398, .353));
        sphere(2, .025, .375, .376, .032, .036, .017);
        sphere(1, .19, .46, .323, .079, .043, .027);
        sphere(1, -.21, .477, .351, .075, .038, .027);
        for (const [x, y, z] of [[-.29,.35,.292],[.19,.40,.276],[.32,.664,.268]] as const) {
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
    if (!geometry) throw new Error('Failed to merge comic virus geometry');
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox!;
    const width = bounds.max.x - bounds.min.x;
    const height = bounds.max.y - bounds.min.y;
    const depth = bounds.max.z - bounds.min.z;
    geometry.translate(-(bounds.max.x + bounds.min.x) * .5, -bounds.min.y, -(bounds.max.z + bounds.min.z) * .5);
    geometry.scale(1 / width, 1 / height, 1 / depth);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
}
