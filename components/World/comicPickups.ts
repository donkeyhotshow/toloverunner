import { SphereGeometry, BoxGeometry, BufferGeometry, Color, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Shape, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type ComicPickup = 'coin' | 'shield' | 'boost' | 'magnet';

export function createComicPickup(kind: ComicPickup): BufferGeometry {
    const parts: BufferGeometry[] = [];
    const add = (source: BufferGeometry, color: string) => {
        const geometry = source.index ? source.toNonIndexed() : source;
        if (source !== geometry) source.dispose();
        const tint = new Color(color);
        const rgb = new Float32Array(geometry.getAttribute('position').count * 3);
        for (let i = 0; i < rgb.length; i += 3) {
            rgb[i] = tint.r; rgb[i + 1] = tint.g; rgb[i + 2] = tint.b;
        }
        geometry.setAttribute('color', new Float32BufferAttribute(rgb, 3));
        parts.push(geometry);
    };
    const plate = (points: ReadonlyArray<readonly [number, number]>, depth: number) => {
        const shape = new Shape();
        points.forEach(([x, y], i) => i === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y));
        shape.closePath();
        return new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .025, bevelSize: .025, bevelSegments: 1, steps: 1 })
            .translate(0, 0, -depth / 2);
    };

    if (kind === 'coin') {
        add(new CylinderGeometry(.51, .51, .15, 20).rotateX(Math.PI / 2), '#FFBC34');
        for (const side of [-1, 1]) {
            add(new TorusGeometry(.445, .046, 6, 20).translate(0, 0, side * .08), '#FFE977');
            add(new CylinderGeometry(.363, .363, .038, 20).rotateX(Math.PI / 2).translate(0, 0, side * .072), '#FFCB4A');
            // Keep the coin silhouette; replace its star with a readable DNA engraving.
            for (let i = 0; i < 7; i++) {
                const y = (i - 3) * .077;
                const x = Math.cos(i * .82) * .132;
                for (const strand of [-1, 1]) {
                    add(new SphereGeometry(.053, 6, 4).scale(1, 1.19, .5)
                        .translate(x * strand, y, side * (.112 + strand * x * .11)),
                        strand === -1 ? '#FFE88D' : '#9E482A');
                }
                if (i % 2 === 0) add(new BoxGeometry(Math.abs(x) * 1.65 + .045, .023, .018)
                    .translate(0, y, side * .11), '#F59237');
            }
        }
    } else if (kind === 'shield') {
        const shield = [[-.41,.37],[.41,.37],[.37,-.03],[.26,-.23],[0,-.46],[-.26,-.23],[-.37,-.03]] as const;
        add(plate(shield, .22), '#5399EF');
        for (const side of [-1, 1]) {
            add(plate(shield, .04).scale(.78,.78,1).translate(0, 0, side * .125), '#85DEF7');
            add(plate([[0,.23],[.11,0],[0,-.21],[-.11,0]], .028).translate(0,0,side * .16), '#FFF9E0');
        }
    } else if (kind === 'boost') {
        const bolt = [[.10,.53],[-.34,-.035],[-.105,-.035],[-.18,-.51],[.34,.11],[.09,.11]] as const;
        add(plate(bolt, .14), '#FF9A37');
        for (const side of [-1, 1]) {
            add(plate(bolt, .025).scale(.76,.76,1).translate(0, 0, side * .082), '#FFE25C');
        }
    } else {
        add(new TorusGeometry(.31,.095,8,16,Math.PI).translate(0,-.01,0), '#C76BF1');
        for (const x of [-.31,.31]) {
            add(new BoxGeometry(.19,.31,.19).translate(x,-.15,0), '#C76BF1');
            add(new BoxGeometry(.2,.13,.2).translate(x,-.30,0), '#E7DFFF');
        }
    }

    const model = mergeGeometries(parts);
    parts.forEach(geometry => geometry.dispose());
    model.computeBoundingBox();
    return model;
}
