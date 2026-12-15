/**
 * @license SPDX-License-Identifier: Apache-2.0
 */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Group, InstancedMesh, Mesh, ShaderMaterial, Vector2 } from 'three';

interface InkOutlineProps {
  pixels?: number;
  name?: string;
}

// An inverted shell, extruded in screen space. Draw only the back faces:
// the original surface hides everything but the outline. Instance buffers
// are shared rather than reuploading geometry or copying per-instance matrices.
export function InkOutline({ pixels = 2, name = 'InkOutline' }: InkOutlineProps) {
  const anchor = useRef<Group>(null);
  const shellRef = useRef<Mesh | null>(null);
  const material = useMemo(() => new ShaderMaterial({
    side: BackSide,
    toneMapped: false,
    uniforms: { uSize: { value: new Vector2(1, 1) }, uPixels: { value: pixels } },
    vertexShader: `
      uniform vec2 uSize;
      uniform float uPixels;
      void main() {
        vec4 point = vec4(position, 1.0);
        vec4 n = vec4(normal, 0.0);
        #ifdef USE_INSTANCING
          point = instanceMatrix * point;
          n = instanceMatrix * n;
        #endif
        vec4 view = modelViewMatrix * point;
        vec4 clip = projectionMatrix * view;
        vec4 clipNormal = projectionMatrix * modelViewMatrix * n;
        vec2 screenNormal = clipNormal.xy * uSize;
        float width = uPixels * mix(1.0, 0.43, smoothstep(12.0, 72.0, -view.z));
        vec2 direction = screenNormal / max(length(screenNormal), 0.0001);
        clip.xy += direction * (2.0 * width / uSize) * clip.w;
        gl_Position = clip;
      }
    `,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.017, 0.012, 0.027, 1.0); }',
  }), [pixels]);

  useLayoutEffect(() => {
    const group = anchor.current;
    const source = group?.parent;
    if (!group || !(source instanceof Mesh)) return;

    const shell = source instanceof InstancedMesh
      ? new InstancedMesh(source.geometry, material, source.instanceMatrix.count)
      : new Mesh(source.geometry, material);
    if (shell instanceof InstancedMesh && source instanceof InstancedMesh) {
      shell.instanceMatrix = source.instanceMatrix;
      shell.count = 0;
    }
    shell.name = name;
    shell.frustumCulled = false;
    group.add(shell);
    shellRef.current = shell;
    return () => {
      group.remove(shell);
      shellRef.current = null;
      material.dispose();
    };
  }, [material, name]);

  useFrame(({ size }) => {
    const dim = material.uniforms.uSize;
    if (dim) dim.value.set(Math.max(1, size.width), Math.max(1, size.height));
    const shell = shellRef.current;
    const original = anchor.current?.parent;
    if (shell instanceof InstancedMesh && original instanceof InstancedMesh) shell.count = original.count;
  }, -0.5);

  return <group ref={anchor} />;
}
