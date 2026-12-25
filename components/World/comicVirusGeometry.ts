import {
    BufferGeometry,
    CapsuleGeometry,
    ConeGeometry,
    IcosahedronGeometry,
    Quaternion,
    SphereGeometry,
    TorusGeometry,
    Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VirusStyle } from './organicCourse';

/**
 * Comic-organic enemy models used by the batched hazard renderer.
 *
 * Every archetype is built from four material layers. Geometry is centered on X/Z
 * and bottom-pivoted on Y so the renderer can keep the road contact and slide
 * clearance aligned with the authoritative gameplay profiles.
 */
export function createComicVirus(kind: VirusStyle): BufferGeometry {
    const layers: BufferGeometry[][] = [[], [], [], []];

    const sphere = (
        layer: number,
        x: number,
        y: number,
        z: number,
        sx: number,
        sy: number,
        sz: number,
    ) => {
        layers[layer]!.push(
            new SphereGeometry(1, 16, 10).scale(sx, sy, sz).translate(x, y, z),
        );
    };

    const rod = (
        layer: number,
        x: number,
        y: number,
        z: number,
        radius: number,
        length: number,
        angle = 0,
        depth = 1,
    ) => {
        layers[layer]!.push(
            new CapsuleGeometry(radius, length, 4, 8)
                .scale(1, 1, depth)
                .rotateZ(angle)
                .translate(x, y, z),
        );
    };

    const segment = (layer: number, start: Vector3, end: Vector3, radius: number) => {
        const direction = end.clone().sub(start);
        const distance = direction.length();
        if (distance < 1e-6) {
            throw new Error('Comic virus limb endpoints must not coincide');
        }
        const center = start.clone().add(end).multiplyScalar(0.5);
        const geometry = new CapsuleGeometry(radius, Math.max(0.02, distance - radius * 2), 4, 8);
        geometry.applyQuaternion(
            new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize()),
        );
        geometry.translate(center.x, center.y, center.z);
        layers[layer]!.push(geometry);
    };

    const eye = (x: number, y: number, z: number, w: number, h: number, gaze = 0) => {
        sphere(2, x, y, z, w, h, 0.064);
        sphere(3, x + gaze, y - h * 0.16, z + 0.053, w * 0.41, h * 0.54, 0.025);
        // Small catchlights give the eyes a wet, dimensional finish and keep
        // expressions readable at runner distance. They share the eye-white
        // material layer, so this adds no draw calls or material switches.
        sphere(2, x - w * 0.19 + gaze * 0.35, y + h * 0.25, z + 0.077, w * 0.15, h * 0.17, 0.012);
    };

    if (kind === 'jump') {
        // RED ROAD-FUSED SPIKER — a recognisable enveloped virus/spore cluster.
        // A central capsid, raised membrane collar and radial glycoprotein spikes
        // create a clean silhouette that reads before the face details.
        // The flattened root spreads into the road like a living membrane. It is
        // deliberately wider than the body, with no visible peg or detached feet.
        sphere(0, 0, 0.045, -0.015, 0.49, 0.045, 0.39);
        sphere(0, -0.27, 0.035, 0.015, 0.24, 0.035, 0.30);
        sphere(0, 0.27, 0.035, 0.015, 0.24, 0.035, 0.30);
        sphere(0, 0, 0.055, -0.29, 0.30, 0.045, 0.19);
        sphere(0, 0, 0.055, 0.25, 0.31, 0.045, 0.20);
        // Short radial root-veins flatten into the road, making the base read as
        // grown tissue rather than a creature standing on top of the track.
        for (const side of [-1, 1] as const) {
            for (const z of [-0.22, 0.02, 0.23] as const) {
                const root = new CapsuleGeometry(0.032, 0.22, 4, 7)
                    .scale(1.55, 0.34, 1)
                    .rotateZ(side * 0.18)
                    .translate(side * 0.39, 0.035, z);
                layers[1]!.push(root);
                sphere(1, side * 0.48, 0.025, z, 0.055, 0.022, 0.075);
            }
        }
        // Raised fleshy folds visually weld the organism to the road surface.
        layers[1]!.push(
            new TorusGeometry(0.34, 0.055, 7, 24)
                .rotateX(Math.PI / 2)
                .scale(1.32, 1, 0.88)
                .translate(0, 0.055, -0.015),
        );
        sphere(0, 0, 0.235, -0.025, 0.355, 0.205, 0.285);
        sphere(0, -0.245, 0.17, -0.035, 0.17, 0.15, 0.24);
        sphere(0, 0.245, 0.17, -0.035, 0.17, 0.15, 0.24);

        // Uneven, upward/outward spikes make the jump silhouette readable at speed.
        const spikes = [
            [-0.43, 0.13, -0.04, 0.30],
            [-0.29, 0.27, -0.08, 0.39],
            [-0.12, 0.34, -0.08, 0.46],
            [0.08, 0.35, -0.08, 0.50],
            [0.28, 0.26, -0.07, 0.40],
            [0.43, 0.12, -0.04, 0.29],
            [-0.34, 0.14, 0.20, 0.25],
            [0.34, 0.14, 0.20, 0.25],
        ] as const;
        for (const [x, y, z, height] of spikes) {
            const radius = height > 0.44 ? 0.095 : 0.078;
            layers[1]!.push(
                new ConeGeometry(radius, height, 8, 1)
                    .rotateZ(-x * 0.48)
                    .translate(x, y + height * 0.43, z),
            );
            sphere(1, x, y, z, radius * 1.08, 0.052, radius * 1.1);
        }

        // Distinct capsid facets and a raised central nucleoid make the red
        // spiker read as a virus rather than a row of generic spikes.
        layers[1]!.push(new IcosahedronGeometry(0.205, 1).scale(1.18, 0.72, 0.86).translate(0, 0.255, -0.015));
        sphere(2, 0, 0.265, 0.205, 0.105, 0.095, 0.035);
        for (const [x, y, z] of [[-0.25,0.30,0.12],[0.25,0.30,0.12],[-0.13,0.39,-0.12],[0.13,0.39,-0.12]] as const) {
            sphere(2, x, y, z, 0.035, 0.035, 0.035);
        }
        // Forward-facing angry face: whites, pupils, brows and a tight mouth.
        eye(-0.145, 0.225, 0.238, 0.078, 0.066, 0.022);
        eye(0.145, 0.225, 0.238, 0.078, 0.066, -0.022);
        rod(3, -0.15, 0.305, 0.275, 0.021, 0.16, 1.78, 0.62);
        rod(3, 0.15, 0.305, 0.275, 0.021, 0.16, 1.36, 0.62);
        sphere(3, 0, 0.105, 0.315, 0.085, 0.027, 0.022);
    } else if (kind === 'slide') {
        // BLUE BACTERIOPHAGE — unmistakable icosahedral head, collar and six-leg tail.
        // Keep the central underpass open: all extra detail stays above/outside it.
        // A faceted raised head/body is carried by three pairs of articulated
        // legs. The central underpass remains completely open for the sliding hero.
        layers[0]!.push(
            new IcosahedronGeometry(0.30, 1)
                .scale(1.08, 0.82, 1.12)
                .translate(0, 0.91, 0.015),
        );
        sphere(0, 0, 0.79, -0.035, 0.22, 0.115, 0.27);

        const legPairs = [
            { z: 0.34, spread: 0.43, kneeY: 0.43, footZ: 0.46 },
            { z: 0.02, spread: 0.49, kneeY: 0.39, footZ: 0.02 },
            { z: -0.31, spread: 0.43, kneeY: 0.43, footZ: -0.43 },
        ] as const;

        for (const pair of legPairs) {
            for (const side of [-1, 1] as const) {
                const hip = new Vector3(side * 0.19, 0.76, pair.z);
                const knee = new Vector3(side * pair.spread, pair.kneeY, pair.z + side * 0.075);
                const foot = new Vector3(side * (pair.spread + 0.035), 0.055, pair.footZ);
                segment(1, hip, knee, 0.052);
                segment(1, knee, foot, 0.043);
                sphere(1, knee.x, knee.y, knee.z, 0.073, 0.073, 0.073);
                sphere(1, foot.x, foot.y, foot.z, 0.095, 0.045, 0.105);
                // Small blue toe/claw tips are accents, not extra collision surfaces.
                sphere(2, foot.x, 0.035, foot.z + 0.055, 0.035, 0.025, 0.055);
            }
        }

        // Small luminous dorsal nodules make the blue phage readable in motion
        // and distinguish the head from the six-leg silhouette.
        for (const [x, z, radius] of [
            [-0.16, -0.16, 0.055], [0, -0.23, 0.065], [0.16, -0.16, 0.055],
        ] as const) {
            sphere(1, x, 1.105, z, radius, 0.075, radius);
            sphere(2, x, 1.16, z, radius * 0.42, 0.018, radius * 0.42);
        }
        // Faceted brow plates and eyes face the approaching runner.
        eye(-0.125, 0.91, 0.278, 0.073, 0.082, 0.014);
        eye(0.125, 0.91, 0.278, 0.073, 0.082, -0.014);
        rod(3, -0.13, 1.005, 0.285, 0.018, 0.14, 1.78, 0.62);
        rod(3, 0.13, 1.005, 0.285, 0.018, 0.14, 1.36, 0.62);
        sphere(3, 0, 0.785, 0.29, 0.075, 0.026, 0.02);
        // Side caps make the head read as a biological crystal, not a plain ball.
        for (const side of [-1, 1] as const) {
            layers[1]!.push(
                new IcosahedronGeometry(0.105, 0)
                    .scale(0.9, 1.15, 0.8)
                    .translate(side * 0.29, 0.87, 0.025),
            );
        }
    } else if (kind === 'dodge') {
        // PURPLE AMOEBOID / CILIATED PROTIST: one broad cell body, visible nucleus,
        // membrane lobes and short cilia. Its solid silhouette has no underpass.
        rod(0, 0, 0.51, -0.078, 0.29, 0.56, 0, 1.05);
        for (const [index, y] of [0.14, 0.39, 0.64, 0.88].entries()) {
            const x = index % 2 ? 0.028 : -0.028;
            rod(0, x, y, -0.008, 0.142, 0.53, Math.PI / 2 + (index % 2 ? 0.09 : -0.12), 1.93);
            for (const dx of [-0.289, 0.289]) sphere(1, x + dx, y + 0.014, 0.099, 0.095, 0.060, 0.12);
        }
        rod(1, 0, 0.30, 0.233, 0.039, 0.29, Math.PI / 2 - 0.27, 1.3);
        sphere(1, -0.166, 0.245, 0.242, 0.123, 0.095, 0.074);
        sphere(1, -0.013, 0.304, 0.247, 0.108, 0.086, 0.081);
        sphere(1, 0.135, 0.359, 0.247, 0.114, 0.083, 0.081);
        for (const [x, y] of [[-0.22, 0.18], [0.21, 0.19], [-0.13, 0.43], [0.24, 0.46], [0.25, 0.54], [0.013, 0.16]] as const) {
            sphere(2, x, y, 0.254, 0.018, 0.013, 0.016);
        }
        // Uneven violet surface nodules break the stacked silhouette.
        for (const [x, y, z, size] of [
            [-0.27, 0.58, 0.15, 0.055], [0.27, 0.34, 0.15, 0.048],
            [-0.24, 0.91, 0.12, 0.045], [0.25, 0.79, 0.14, 0.052],
        ] as const) {
            sphere(1, x, y, z, size, size * 0.72, size);
            sphere(2, x, y + size * 0.65, z + size * 0.55, size * 0.24, size * 0.18, size * 0.18);
        }
        // Amoeba nucleus and contractile vacuoles: large, simple landmarks
        // remain visible at distance; tiny surface pearls are secondary detail.
        sphere(0, 0.02, 0.54, -0.105, 0.205, 0.245, 0.17);
        layers[1]!.push(new TorusGeometry(0.205, 0.045, 8, 20).rotateX(Math.PI / 2).scale(1.05, 0.82, 1).translate(0.02, 0.54, 0.12));
        sphere(2, -0.25, 0.56, 0.205, 0.075, 0.095, 0.035);
        sphere(2, 0.27, 0.38, 0.18, 0.055, 0.07, 0.03);
        // Short cilia form a readable fringe but stay inside the authored bulk.
        for (let index = 0; index < 10; index++) {
            const angle = (index / 10) * Math.PI * 2;
            const x = Math.cos(angle) * 0.34;
            const y = 0.52 + Math.sin(angle) * 0.34;
            segment(1, new Vector3(x * 0.94, y, 0.02), new Vector3(x * 1.16, y + Math.sin(angle) * 0.055, 0.02), 0.018);
        }
        eye(-0.147, 0.73, 0.272, 0.105, 0.072, 0.024);
        eye(0.152, 0.725, 0.275, 0.092, 0.062, -0.030);
        rod(3, -0.145, 0.779, 0.295, 0.020, 0.17, 1.82, 0.69);
        rod(3, 0.156, 0.771, 0.300, 0.019, 0.14, 1.35, 0.69);
        sphere(3, 0.045, 0.59, 0.279, 0.125, 0.054, 0.039);
    } else {
        // MINT ROD-SHAPED BACTERIUM: a capsule cell with polar flagella, pili,
        // a visible nucleoid and budding membrane detail. This remains the
        // small friendly slide-knockout target, not a generic round blob.
        sphere(0, -0.08, 0.45, 0, 0.41, 0.39, 0.36);
        sphere(1, 0.30, 0.64, 0.064, 0.17, 0.18, 0.22);
        sphere(1, -0.34, 0.70, -0.04, 0.125, 0.15, 0.19);
        sphere(1, -0.25, 0.498, 0.313, 0.10, 0.057, 0.032);
        // Rod-cell architecture: a soft capsule membrane, polar end caps,
        // inner nucleoid and two looping flagella distinguish a bacterium
        // from the spherical virus and amoeboid blocker silhouettes.
        rod(0, -0.035, 0.44, -0.015, 0.285, 0.34, Math.PI / 2 - 0.12, 1.05);
        sphere(1, -0.40, 0.45, 0.015, 0.105, 0.235, 0.235);
        sphere(1, 0.33, 0.43, 0.02, 0.11, 0.22, 0.22);
        // Nucleoid is a visible internal strand, not a face-like decoration.
        for (let index = 0; index < 5; index++) {
            const x = -0.19 + index * 0.085;
            rod(2, x, 0.46 + Math.sin(index * 1.4) * 0.075, 0.205, 0.018, 0.12, 0.7 + index * 0.22, 0.7);
        }
        // Polar flagella curve backward from the cell body.
        for (const side of [-1, 1] as const) {
            const start = new Vector3(side * 0.43, 0.43, -0.02);
            const mid = new Vector3(side * 0.59, 0.60, -0.12);
            const end = new Vector3(side * 0.72, 0.40, -0.24);
            segment(1, start, mid, 0.018);
            segment(1, mid, end, 0.014);
        }
        eye(-0.15, 0.495, 0.33, 0.093, 0.105, -0.006);
        eye(0.066, 0.53, 0.33, 0.08, 0.095, 0.027);
        layers[3]!.push(new TorusGeometry(0.073, 0.023, 6, 10, Math.PI).rotateZ(Math.PI).translate(-0.04, 0.398, 0.353));
        sphere(2, 0.025, 0.375, 0.376, 0.032, 0.036, 0.017);
        sphere(1, 0.19, 0.46, 0.323, 0.079, 0.043, 0.027);
        sphere(1, -0.21, 0.477, 0.351, 0.075, 0.038, 0.027);
        // Budding cell texture: small raised membrane pearls with restrained
        // highlights, avoiding noisy detail at the runner's viewing distance.
        for (const [x, y, z, size] of [
            [-0.36, 0.56, 0.13, 0.052], [0.28, 0.32, 0.16, 0.046],
            [0.02, 0.82, 0.12, 0.048], [-0.28, 0.83, -0.08, 0.04],
            [0.34, 0.68, -0.12, 0.044],
        ] as const) {
            sphere(1, x, y, z, size, size * 0.72, size);
            sphere(2, x - size * 0.22, y + size * 0.42, z + size * 0.72, size * 0.22, size * 0.16, size * 0.12);
        }
        for (const [x, y, z] of [[-0.29, 0.35, 0.292], [0.19, 0.40, 0.276], [0.32, 0.664, 0.268]] as const) {
            sphere(1, x, y, z, 0.062, 0.034, 0.026);
            sphere(2, x - 0.015, y + 0.01, z + 0.025, 0.015, 0.010, 0.009);
        }
    }

    const mergedLayers = layers.map((parts) => {
        // Three.js requires every geometry in a merge batch to agree on index
        // representation. PolyhedronGeometry (used by the blue crystal head)
        // is non-indexed, while the primitive geometries are indexed.
        const requiresNonIndexed = parts.some((part) => part.index === null);
        const mergeParts = requiresNonIndexed
            ? parts.map((part) => (part.index === null ? part : part.toNonIndexed()))
            : parts;
        const mergedLayer = mergeGeometries(mergeParts);
        parts.forEach((part) => part.dispose());
        if (requiresNonIndexed) {
            mergeParts.forEach((part, index) => {
                if (mergeParts[index] !== parts[index]) {
                    // Dispose only converted temporary geometries; original
                    // source geometries were disposed above.
                    if (!parts.includes(mergeParts[index]!)) mergeParts[index]!.dispose();
                }
            });
        }
        if (!mergedLayer) {
            throw new Error(`Failed to merge comic virus material layer for "${kind}"`);
        }
        return mergedLayer;
    });

    // Material layers may now differ in index representation (the slide
    // archetype contains a non-indexed polyhedron). Normalize the final batch
    // as well, otherwise the grouped merge would still fail.
    const finalRequiresNonIndexed = mergedLayers.some((layer) => layer.index === null);
    const finalMergeParts = finalRequiresNonIndexed
        ? mergedLayers.map((layer) => (layer.index === null ? layer : layer.toNonIndexed()))
        : mergedLayers;
    const geometry = mergeGeometries(finalMergeParts, true);
    mergedLayers.forEach((layer) => layer.dispose());
    if (finalRequiresNonIndexed) {
        finalMergeParts.forEach((part, index) => {
            if (part !== mergedLayers[index]) part.dispose();
        });
    }
    if (!geometry) {
        throw new Error(`Failed to merge comic virus geometry for "${kind}"`);
    }

    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox!;
    const width = bounds.max.x - bounds.min.x;
    const height = bounds.max.y - bounds.min.y;
    const depth = bounds.max.z - bounds.min.z;

    if (width <= 0 || height <= 0 || depth <= 0) {
        geometry.dispose();
        throw new Error(`Comic virus geometry has invalid bounds for "${kind}"`);
    }

    geometry.translate(
        -(bounds.max.x + bounds.min.x) * 0.5,
        -bounds.min.y,
        -(bounds.max.z + bounds.min.z) * 0.5,
    );
    geometry.scale(1 / width, 1 / height, 1 / depth);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    return geometry;
}
