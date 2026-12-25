/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Adaptive culling controller.
 *
 * PerformanceManager samples frame pacing in RenderController. This component
 * feeds the averaged FPS into DynamicCullingManager at a low, bounded cadence.
 * World renderers consume the resulting distances; the camera far plane is
 * intentionally left unchanged so distant landmarks remain visible.
 */
import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { getPerformanceManager } from '../../infrastructure/performance/PerformanceManager';
import { getDynamicCullingManager } from '../../infrastructure/rendering/DynamicCullingManager';
import { getLODManager } from './LODSystem';

const UPDATE_INTERVAL_SECONDS = 1;

export const LODController: React.FC = () => {
  const elapsedRef = useRef(0);

  useFrame((_state, delta) => {
    if (!Number.isFinite(delta) || delta <= 0 || delta > 0.25) {
      elapsedRef.current = 0;
      return;
    }

    elapsedRef.current += delta;
    if (elapsedRef.current < UPDATE_INTERVAL_SECONDS) return;
    elapsedRef.current %= UPDATE_INTERVAL_SECONDS;

    const metrics = getPerformanceManager().getMetrics();
    const fps = metrics.averageFps > 0 ? metrics.averageFps : metrics.fps;
    if (!Number.isFinite(fps) || fps <= 0) return;

    getDynamicCullingManager().update(fps);
    // Feed the restored per-object LOD manager from the same measured frame budget.
    const quality = fps >= 58 ? 1 : fps >= 50 ? 0.9 : fps >= 42 ? 0.78 : fps >= 34 ? 0.66 : 0.55;
    getLODManager().setGlobalQuality(quality);
  });

  return null;
};

LODController.displayName = 'LODController';
export default LODController;
