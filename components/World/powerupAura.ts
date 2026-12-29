/**
 * Keep each power-up aura's authored opacity while pulsing it near expiry.
 * The visual warning must not overwrite the material's base opacity.
 */
export function powerupAuraOpacity(baseOpacity: number, remainingSeconds: number, elapsedSeconds: number): number {
  const base = Number.isFinite(baseOpacity) ? Math.max(0, Math.min(1, baseOpacity)) : 0;
  if (!Number.isFinite(remainingSeconds) || remainingSeconds <= 0 || remainingSeconds > 2) return base;
  const elapsed = Number.isFinite(elapsedSeconds) ? elapsedSeconds : 0;
  const pulse = 0.35 + (Math.sin(elapsed * 18) * 0.5 + 0.5) * 0.65;
  return base * pulse;
}

/**
 * Fresnel falloff for the shield dome, injected into a MeshBasicMaterial via
 * `onBeforeCompile`. A flat 20% cyan fill over the maroon track mixes to a muddy
 * grey disc; keeping the centre almost clear and lifting the silhouette edge to
 * a brighter, bluer rim makes it read as a glass bubble. The authored
 * `opacity` (and its expiry pulse) still scales the whole effect, so no uniform
 * or per-frame work is added.
 */
export const SHIELD_FRESNEL_CENTER = 0.45;
export const SHIELD_FRESNEL_EDGE_BOOST = 2.6;

export function applyShieldFresnel(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', 'varying vec3 vShieldNormal;\nvarying vec3 vShieldView;\nvoid main() {')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vShieldNormal = normalize(normalMatrix * normal);
  vShieldView = normalize(-(modelViewMatrix * vec4(position, 1.0)).xyz);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', 'varying vec3 vShieldNormal;\nvarying vec3 vShieldView;\nvoid main() {')
    .replace(
      '#include <opaque_fragment>',
      `float shieldRim = pow(1.0 - abs(dot(normalize(vShieldNormal), normalize(vShieldView))), 2.2);
  diffuseColor.a *= ${SHIELD_FRESNEL_CENTER.toFixed(2)} + ${SHIELD_FRESNEL_EDGE_BOOST.toFixed(2)} * shieldRim;
  outgoingLight = mix(outgoingLight, vec3(0.80, 0.96, 1.0), shieldRim * 0.7);
  #include <opaque_fragment>`,
    );
}

/**
 * Three.js shares compiled programs by `customProgramCacheKey`, which defaults to
 * `onBeforeCompile.toString()`. CurvedWorldEffect wraps every material's hook in the
 * same function, so without an explicit key the dome would reuse (or hand out) the
 * program of any other MeshBasicMaterial and the fresnel would silently not apply.
 */
export const shieldFresnelProgramKey = (): string => 'shield-fresnel-v1';
