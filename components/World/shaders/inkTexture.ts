import type { MeshToonMaterial } from 'three';

export type CellInk = 'spores' | 'ridges' | 'plates';

/** Object-space patterns stick to each instanced cartoon cell as it moves.
 * Distance/derivative fade keeps close ink legible without distant shimmer. */
export function applyCellInk(material: MeshToonMaterial, kind: CellInk) {
  const pattern = kind === 'spores' ? `
    vec2 p = vec2(vCellPoint.x + vCellPoint.z * 0.39, vCellPoint.y) * 10.0;
    vec2 dotPos = fract(p + vec2(mod(floor(p.y), 2.0) * 0.5, 0.0)) - 0.5;
    float mark = 1.0 - smoothstep(0.11, 0.21, length(dotPos));
    float shine = 1.0 - smoothstep(0.23, 0.31, length(dotPos - vec2(0.03, 0.08)));
  ` : kind === 'ridges' ? `
    vec2 p = vec2(vCellPoint.x * 12.0 + sin(vCellPoint.y * 10.0 + vCellPoint.z) * 0.32, vCellPoint.y);
    float rib = abs(fract(p.x) - 0.5);
    float mark = (1.0 - smoothstep(0.05, 0.18, rib)) * smoothstep(0.01, 0.28, -p.y);
    float shine = (1.0 - smoothstep(0.04, 0.16, abs(fract(p.x + 0.25) - 0.5))) * 0.60;
  ` : `
    vec2 p = vec2(vCellPoint.y * 11.0 - abs(vCellPoint.x) * 2.0 + vCellPoint.z * 0.42, vCellPoint.y);
    float mark = 1.0 - smoothstep(0.075, 0.17, abs(fract(p.x) - 0.5));
    float shine = (1.0 - smoothstep(0.04, 0.15, abs(fract(p.x + 0.19) - 0.5))) * 0.80;
  `;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vCellPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvCellPoint = position;',
    );
    shader.fragmentShader = 'varying vec3 vCellPoint;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
      ${pattern}
      float readable = 1.0 - smoothstep(0.15, 0.45, length(fwidth(p)));
      diffuseColor.rgb *= 1.0 - mark * readable * 0.36;
      // Form shading: lit crown, darker belly. Gives the flat sticker body real volume.
      diffuseColor.rgb *= 0.70 + 0.40 * smoothstep(-0.55, 0.85, normalize(vNormal).y);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.83, 0.76), shine * readable * 0.13);
      `,
    );
  };
  material.customProgramCacheKey = () => `comic-cell-ink-${kind}`;
  return material;
}
