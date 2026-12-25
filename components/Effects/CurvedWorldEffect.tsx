/**
 * CurvedWorldEffect
 *
 * Applies a restrained world-space downward bend to built-in Three.js mesh
 * materials. The custom road/wall shaders receive the same curvature through
 * their explicit uCurvature uniform in roadShaders.ts.
 *
 * Unlike the deleted implementation, this does not overwrite ShaderMaterial
 * instances or indiscriminately prepend GLSL before shader directives.
 */
import React, { useCallback, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { Material, Mesh, Object3D } from 'three';

const WORLD_CURVATURE = 0.00018;
const RESCAN_INTERVAL = 0.75;

type ShaderParameters = Parameters<Material['onBeforeCompile']>[0];
type ShaderRenderer = Parameters<Material['onBeforeCompile']>[1];

interface OriginalMaterialHooks {
  onBeforeCompile: Material['onBeforeCompile'];
  customProgramCacheKey: Material['customProgramCacheKey'];
}

export const CurvedWorldEffect: React.FC = () => {
  const { scene } = useThree();
  const originalHooks = useRef(new Map<Material, OriginalMaterialHooks>());
  const scanElapsed = useRef(0);

  const patchMaterial = useCallback((material: Material) => {
    if ((material as Material & { isShaderMaterial?: boolean }).isShaderMaterial) return;
    if (originalHooks.current.has(material)) return;

    const originalOnBeforeCompile = material.onBeforeCompile;
    const originalProgramCacheKey = material.customProgramCacheKey;

    material.onBeforeCompile = function (shader: ShaderParameters, renderer: ShaderRenderer) {
      originalOnBeforeCompile.call(this, shader, renderer);

      const commonToken = '#include <common>';
      const projectToken = '#include <project_vertex>';
      if (!shader.vertexShader.includes(commonToken) || !shader.vertexShader.includes(projectToken)) return;
      if (shader.vertexShader.includes('uWorldCurvature')) return;

      shader.uniforms.uWorldCurvature = { value: WORLD_CURVATURE };
      shader.vertexShader = shader.vertexShader.replace(
        commonToken,
        `${commonToken}\nuniform float uWorldCurvature;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        projectToken,
        `${projectToken}
        // Bend the already transformed vertex, preserving instancing and batching.
        vec3 worldUpInView = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
        float curvedWorldDistance = max(0.0, -mvPosition.z);
        float curvedWorldBend = curvedWorldDistance * curvedWorldDistance * uWorldCurvature;
        mvPosition.xyz -= worldUpInView * curvedWorldBend;
        gl_Position = projectionMatrix * mvPosition;`
      );
    };

    material.customProgramCacheKey = function () {
      return `${originalProgramCacheKey.call(this)}|curved-world-v1`;
    };
    material.needsUpdate = true;
    originalHooks.current.set(material, {
      onBeforeCompile: originalOnBeforeCompile,
      customProgramCacheKey: originalProgramCacheKey,
    });
  }, []);

  const scanScene = useCallback(() => {
    scene.traverse((object: Object3D) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach(patchMaterial);
    });
  }, [scene, patchMaterial]);

  useEffect(() => {
    scanScene();
    const hooks = originalHooks.current;
    return () => {
      hooks.forEach((original, material) => {
        material.onBeforeCompile = original.onBeforeCompile;
        material.customProgramCacheKey = original.customProgramCacheKey;
        material.needsUpdate = true;
      });
      hooks.clear();
    };
  }, [scanScene]);

  useFrame((_state, delta) => {
    scanElapsed.current += Math.max(0, delta);
    if (scanElapsed.current < RESCAN_INTERVAL) return;
    scanElapsed.current = 0;
    scanScene();
  }, [scanScene]);

  return null;
};

CurvedWorldEffect.displayName = 'CurvedWorldEffect';
export default CurvedWorldEffect;
