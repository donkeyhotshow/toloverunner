import { BufferGeometry, ConeGeometry, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VirusStyle } from './organicCourse';

// Parts are merged by ink color, then instanced by hazard type. Normalized
// width and height keep the visible masks aligned with authored hit widths.
export function createComicVirus(kind: VirusStyle): BufferGeometry {
  const layers: BufferGeometry[][] = [[], [], [], []];
  const sphere = (layer: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    layers[layer]!.push(new SphereGeometry(1, 11, 8).scale(sx, sy, sz).translate(x, y, z));
  };
  const spike = (x: number, y: number, angle: number) => {
    layers[1]!.push(new ConeGeometry(0.105, 0.25, 6).rotateZ(angle).translate(x, y, 0.035));
  };

  if (kind === 'jump') {
    sphere(0, 0, -0.06, 0, 0.42, 0.39, 0.38);
    for (let i = 0; i < 5; i++) {
      const angle = (i - 2) * 0.53;
      spike(-Math.sin(angle) * 0.39, -0.04 + Math.cos(angle) * 0.39, angle);
    }
    sphere(1, -0.23, -0.18, 0.34, 0.059, 0.039, 0.022);
    sphere(1,  0.23, -0.18, 0.34, 0.059, 0.039, 0.022);
    for (const x of [-0.29, 0, 0.29]) sphere(1, x, 0.14, 0.27, 0.052, 0.078, 0.069);
  } else if (kind === 'slide') {
    sphere(0, 0, 0.055, 0, 0.49, 0.35, 0.38);
    for (const x of [-0.35, 0, 0.35]) {
      sphere(0, x, -0.24, 0.06, 0.11, 0.23, 0.20);
      sphere(1, x, -0.36, 0.075, 0.075, 0.105, 0.12);
    }
    sphere(1, 0, 0.27, 0.28, 0.25, 0.065, 0.045);
    for (const x of [-0.39, 0.39]) sphere(1, x, 0.13, 0.21, 0.13, 0.055, 0.11);
  } else {
    // Three stacked lobes read as a vertical barricade, not a jump target.
    for (const y of [-0.30, -0.035, 0.21]) {
      sphere(0, 0, y, 0, 0.46, 0.20, 0.35);
      sphere(1, -0.39, y, 0.025, 0.12, 0.083, 0.17);
      sphere(1, 0.39, y, 0.025, 0.12, 0.083, 0.17);
    }
    sphere(1, -0.19, 0.36, 0.07, 0.15, 0.13, 0.20);
    sphere(1, 0.19, 0.36, 0.07, 0.15, 0.13, 0.20);
    for (const x of [-0.22, 0.22]) sphere(1, x, -0.25, 0.28, 0.11, 0.036, 0.09);
  }

  const eyeY = kind === 'dodge' ? 0.17 : kind === 'slide' ? 0.045 : 0.01;
  const eyeS = kind === 'dodge' ? 0.062 : 0.11;
  for (const side of [-1, 1]) {
    sphere(2, side * 0.136, eyeY, 0.345, 0.103, eyeS, 0.065);
    sphere(3, side * 0.119 - 0.01, eyeY - 0.009, 0.397, 0.039, eyeS * 0.54, 0.025);
  }
  sphere(3, 0, eyeY - eyeS - 0.038, 0.362, kind === 'slide' ? 0.11 : 0.074, eyeS * 0.31, 0.029);

  const merged = layers.map(parts => {
    const layer = mergeGeometries(parts);
    parts.forEach(part => part.dispose());
    return layer;
  });
  const geometry = mergeGeometries(merged, true);
  merged.forEach(layer => layer.dispose());
  // Match collision and floor cues: normalized dimensions are scaled per
  // obstacle instance; added eyes/spikes cannot silently grow the hitbox.
  geometry.center();
  const bounds = geometry.boundingBox!;
  geometry.scale(1 / (bounds.max.x - bounds.min.x), 1 / (bounds.max.y - bounds.min.y), 1 / (bounds.max.z - bounds.min.z));
  geometry.computeBoundingSphere();
  return geometry;
}
