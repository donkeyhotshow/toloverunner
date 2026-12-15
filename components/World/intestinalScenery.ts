import { BufferGeometry, Color, Float32BufferAttribute, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type TissueProp = 'villi' | 'cells' | 'watcher';

export const SCENERY_PERIOD = 132;
export const SCENERY_BEHIND = 13;

/** Repeat in world space; the seam always stays outside the visible corridor. */
export function sceneryDepth(distance: number, offset: number) {
  const phase = (distance - offset - SCENERY_BEHIND) % SCENERY_PERIOD;
  return (phase > 0 ? phase - SCENERY_PERIOD : phase) + SCENERY_BEHIND;
}

export function formTissueProp(kind: TissueProp): BufferGeometry {
  const parts: BufferGeometry[] = [];
  const add = (source: BufferGeometry, color: string) => {
    const geo = source.index ? source.toNonIndexed() : source;
    if (geo !== source) source.dispose();
    const c = new Color(color);
    const rgb: number[] = [];
    for (let i = 0; i < geo.getAttribute('position').count; i++) rgb.push(c.r, c.g, c.b);
    geo.setAttribute('color', new Float32BufferAttribute(rgb, 3));
    parts.push(geo);
  };
  const blob = (x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, roll = 0) =>
    add(new SphereGeometry(1, 9, 6).scale(sx, sy, sz).rotateZ(roll).translate(x, y, z), color);

  if (kind === 'villi') {
    // Tissue fingers share a wide base, with muted pink tips like an inked coral bed.
    blob(0,.13,0,.54,.23,1.04,'#703451');
    for (let i = 0; i < 5; i++) {
      const z = (i - 2) * .36;
      const h = [.54,.79,.96,.67,.43][i]!;
      blob(i % 2 ? -.11 : .10,h * .46,z,.20,h * .57,.24,i % 2 ? '#a75972' : '#92516c',.11 * (i - 2));
      blob(i % 2 ? -.14 : .11,h * .81,z + .12,.087,h * .14,.065,'#d98b97',.11 * (i - 2));
    }
  } else if (kind === 'cells') {
    // Little red cells out on the rim of the scene, never gold or coin-shaped head on.
    for (const [x,y,z,tilt] of [[0,0,0,.26], [.77,.56,-.35,-.44], [-.27,1.18,-.77,.75]] as const) {
      blob(x,y,z,.50,.34,.115,'#963f5e',tilt);
      add(new TorusGeometry(.27,.097,5,13).scale(1.36,.86,.78).rotateZ(tilt).translate(x,y,z + .078),'#ba5871');
      blob(x - .14,y + .135,z + .14,.135,.038,.039,'#da7c88',tilt);
    }
  } else {
    // A bored immune lookout: off track, arms folded, floppy lobes and tiny coffee cup.
    blob(0,0,0,.66,.57,.36,'#8b7ea6');
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7;
      blob(Math.cos(a)*.58,Math.sin(a)*.51,-.015,.22,.19,.23,'#8b7ea6',a);
    }
    blob(-.17,.065,.337,.124,.087,.066,'#f3dccd');
    blob(.13,.065,.343,.134,.087,.066,'#f3dccd');
    blob(-.125,.041,.400,.040,.050,.027,'#292139');
    blob(.175,.041,.404,.042,.050,.028,'#292139');
    blob(0,.135,.392,.34,.043,.044,'#756485',-.10);
    blob(-.063,-.15,.344,.117,.026,.029,'#3d2a42',.12);
    blob(-.08,-.31,.34,.40,.095,.12,'#a89aba',.31);
    blob(.18,-.29,.39,.36,.087,.115,'#b6a2c3',-.22);
    blob(.49,-.14,.35,.113,.145,.12,'#e2a181',.13);
    blob(.49,-.03,.363,.111,.034,.115,'#613954');
  }
  const result = mergeGeometries(parts);
  parts.forEach(geo => geo.dispose());
  result.computeBoundingSphere();
  return result;
}
