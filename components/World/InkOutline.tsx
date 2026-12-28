/**
 * @license SPDX-License-Identifier: Apache-2.0
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Color, Group, InstancedMesh, Mesh, ShaderMaterial, Vector2 } from 'three';

interface InkOutlineProps {
  pixels?: number;
  name?: string;
  inkColor?: string;
  /** Optional bright sticker rim drawn outside the dark ink so a silhouette still reads against dark tunnel walls. */
  rimColor?: string;
  rimPixels?: number;
  rimName?: string;
}

const VERTEX = `
  uniform vec2 uSize;
  uniform float uPixels;
  uniform float uRadius;
  void main() {
    vec4 point = vec4(position, 1.0);
    vec4 n = vec4(normal, 0.0);
    float instanceScale = 1.0;
    #ifdef USE_INSTANCING
      point = instanceMatrix * point;
      n = instanceMatrix * n;
      instanceScale = max(length(instanceMatrix[0].xyz), max(length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)));
    #endif
    vec4 view = modelViewMatrix * point;
    vec4 clip = projectionMatrix * view;
    vec4 clipNormal = projectionMatrix * modelViewMatrix * n;
    vec2 screenNormal = clipNormal.xy * uSize;
    // Distance falloff + soft near-cull so thin pickups never flash as black blobs.
    float distFade = mix(0.62, 0.38, smoothstep(6.0, 48.0, -view.z));
    float modelScale = max(length(modelViewMatrix[0].xyz), max(length(modelViewMatrix[1].xyz), length(modelViewMatrix[2].xyz)));
    float projectedRadius = uRadius * modelScale * instanceScale * projectionMatrix[1][1] * uSize.y
      / max(2.0 * -view.z, 0.001);
    float sizeFade = smoothstep(2.5, 6.5, projectedRadius);
    float width = uPixels * distFade * sizeFade;
    // Smoothstep taper instead of a hard discard (avoids outline pop on approach).
    float presence = smoothstep(0.18, 0.42, width);
    width = max(width * presence, 0.0);
    if (presence < 0.02) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec2 direction = screenNormal / max(length(screenNormal), 0.0001);
    clip.xy += direction * (2.0 * width / uSize) * clip.w;
    gl_Position = clip;
  }
`;

function createShell(pixels: number, fragmentShader: string, uniforms: Record<string, { value: unknown }> = {}) {
  return new ShaderMaterial({
    side: BackSide,
    depthTest: true,
    depthWrite: false,
    toneMapped: false,
    uniforms: { uSize: { value: new Vector2(1, 1) }, uPixels: { value: pixels }, uRadius: { value: 1 }, ...uniforms },
    vertexShader: VERTEX,
    fragmentShader,
  });
}

// An inverted shell, extruded in screen space. Draw only the back faces:
// the original surface hides everything but the outline. Instance buffers
// are shared rather than reuploading geometry or copying per-instance matrices.
export function InkOutline({ pixels = 2, name = 'InkOutline', inkColor = '#21122E', rimColor, rimPixels = 2.2, rimName = 'InkRim' }: InkOutlineProps) {
  const anchor = useRef<Group>(null);
  const shellRef = useRef<Mesh | null>(null);
  const rimRef = useRef<Mesh | null>(null);
  const material = useMemo(() => createShell(
    pixels,
    'uniform vec3 uInk; void main() { gl_FragColor = vec4(uInk, 1.0); }',
    { uInk: { value: new Color(inkColor) } },
  ), [pixels, inkColor]);
  // The rim is a wider shell behind the ink: it never writes depth, so the dark
  // ink (drawn afterwards) and the real surface still win wherever they overlap.
  const rimMaterial = useMemo(() => {
    if (!rimColor) return null;
    const material = createShell(
      pixels + rimPixels,
      'uniform vec3 uRim; void main() { gl_FragColor = vec4(uRim, 1.0); }',
      { uRim: { value: new Color(rimColor) } },
    );
    material.depthWrite = false;
    return material;
  }, [pixels, rimColor, rimPixels]);

  useLayoutEffect(() => {
    const group = anchor.current;
    const source = group?.parent;
    if (!group || !(source instanceof Mesh)) return;
    if (!source.geometry.boundingSphere) source.geometry.computeBoundingSphere();
    const sourceRadius = source.geometry.boundingSphere?.radius ?? 1;
    material.uniforms.uRadius!.value = sourceRadius;
    if (rimMaterial) rimMaterial.uniforms.uRadius!.value = sourceRadius;

    const build = (shellMaterial: ShaderMaterial, shellName: string, renderOrder: number) => {
      const shell = source instanceof InstancedMesh
        ? new InstancedMesh(source.geometry, shellMaterial, source.instanceMatrix.count)
        : new Mesh(source.geometry, shellMaterial);
      if (shell instanceof InstancedMesh && source instanceof InstancedMesh) {
        shell.instanceMatrix = source.instanceMatrix;
        shell.count = 0;
      }
      shell.name = shellName;
      shell.frustumCulled = false;
      shell.renderOrder = renderOrder;
      group.add(shell);
      return shell;
    };

    shellRef.current = build(material, name, 0);
    rimRef.current = rimMaterial ? build(rimMaterial, rimName, -1) : null;
    return () => {
      for (const shell of [shellRef.current, rimRef.current]) if (shell) group.remove(shell);
      shellRef.current = null;
      rimRef.current = null;
      material.dispose();
      rimMaterial?.dispose();
    };
  }, [material, rimMaterial, name, rimName]);

  useFrame(({ size }) => {
    const width = Math.max(1, size.width);
    const height = Math.max(1, size.height);
    (material.uniforms.uSize?.value as Vector2 | undefined)?.set(width, height);
    (rimMaterial?.uniforms.uSize?.value as Vector2 | undefined)?.set(width, height);
    const original = anchor.current?.parent;
    const inkShell = shellRef.current;
    if (inkShell instanceof InstancedMesh && original instanceof InstancedMesh) inkShell.count = original.count;
    const rimShell = rimRef.current;
    if (rimShell instanceof InstancedMesh && original instanceof InstancedMesh) rimShell.count = original.count;
  }, -0.5);

  return <group ref={anchor} />;
}
