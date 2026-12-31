/**
 * RenderController - Ensures rendering happens and monitors performance
 *
 * R3F 8.15.16 should render automatically with frameloop="always",
 * but in some configurations it doesn't. This component provides
 * a fallback manual render when needed.
 */
import React, { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { getPerformanceManager } from '../../infrastructure/performance/PerformanceManager';
import { getQualityPixelRatio } from '../../core/performance/qualityRenderScale';
import { registerGameLoopCallback, unregisterGameLoopCallback } from './GameLoopRegistry';
import { logger } from '../../utils/logger';

export const RenderController: React.FC = () => {
  const { gl } = useThree();
  const isDev = import.meta.env.DEV;

  // Initialize PerformanceManager with renderer
  useEffect(() => {
    const perfManager = getPerformanceManager();
    perfManager.setRenderer(gl);
    perfManager.start();
    gl.info.autoReset = true;
    if (isDev) logger.log('🎮 RenderController initialized');
    return () => {
      perfManager.stop();
      perfManager.setRenderer(null);
    };
  }, [gl, isDev]);

  // Apply the active quality profile to the actual WebGL backing resolution.
  // Canvas keeps its initial DPR prop; this listener updates the renderer whenever
  // the adaptive quality manager changes profile.
  useEffect(() => {
    const applyResolution = () => {
      if (typeof window === 'undefined') return;
      const isMobile = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const nextPixelRatio = getQualityPixelRatio(
        getPerformanceManager().getCurrentQuality(),
        window.devicePixelRatio,
        isMobile,
      );
      if (Math.abs(gl.getPixelRatio() - nextPixelRatio) > 0.01) {
        gl.setPixelRatio(nextPixelRatio);
      }
    };

    applyResolution();
    window.addEventListener('tolove:quality-changed', applyResolution);
    return () => window.removeEventListener('tolove:quality-changed', applyResolution);
  }, [gl]);

  useEffect(() => {
    const callback = (delta: number, _time: number) => {
      const perfManager = getPerformanceManager();
      const currentStatus = useStore.getState().status;

      // Update manager every frame for accurate FPS calculation
      perfManager.update(delta, currentStatus === GameStatus.MENU);
    };

    registerGameLoopCallback('renderUpdate', callback);
    return () => unregisterGameLoopCallback('renderUpdate', callback);
  }, []);

  return null;
};

RenderController.displayName = 'RenderController';
export default RenderController;
