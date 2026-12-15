import { BufferGeometry, CatmullRomCurve3, CylinderGeometry, Quaternion, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function createGenePickup() {
    const point = (t: number, phase: number) => {
        const angle = Math.PI * 2 * t + phase;
        return new Vector3(Math.sin(angle) * .215, (t - .5) * .86, Math.cos(angle) * .215);
    };
    const parts: BufferGeometry[] = [0, Math.PI].map(phase => new TubeGeometry(
        new CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => point(i / 16, phase))), 18, .05, 7, false,
    ));
    const up = new Vector3(0, 1, 0);
    for (const t of [.14, .32, .50, .68, .86]) {
        const a = point(t, Math.PI);
        const b = point(t, 0);
        const direction = b.clone().sub(a).normalize();
        const rung = new CylinderGeometry(.031, .031, .40, 6, 1);
        const axis = up.clone().cross(direction).normalize();
        const angle = up.angleTo(direction);
        if (axis.lengthSq() > 0) {
            // A horizontal rung aligned with the two rotating strands.
            const q = new Quaternion().setFromAxisAngle(axis, angle);
            rung.applyQuaternion(q);
        }
        rung.translate(0, a.y, 0);
        parts.push(rung);
    }
    const geo = mergeGeometries(parts);
    for (const part of parts) part.dispose();
    return geo;
}
