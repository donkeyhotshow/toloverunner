/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * SceneController - Single physics instance, components read from store.
 * Physics is driven exclusively by WorldLevelManager -> World/hooks/useGamePhysics.
 * PlayerController is a pure renderer - reads position from store only.
 * EnhancedControls (mounted in App.tsx) owns all input handling.
 */

import React, { Suspense, useEffect } from 'react';
import { useStore } from '../../store';
import { GameStatus } from '../../types';

import WorldLevelManager from './WorldLevelManager';
import { Environment } from './Environment';
import { PlayerController } from '../player/PlayerController';
import CameraController from './CameraController';
import { FinishDirector } from './FinishDirector';
import { SlideKnockoutEffect } from './SlideKnockoutEffect';
import { GameLoopRunner } from '../System/GameLoopRunner';
import { RemotePlayer } from './RemotePlayer';
import { MenuBackdrop } from './MenuBackdrop';
import { LODController } from './LODController';
import { PostProcessing } from './PostProcessing';
import SpeedLinesEffect from '../Effects/SpeedLinesEffect';
import { LocalLeaderboardRecorder } from '../System/LocalLeaderboardRecorder';
import { ParticleSystem } from './ParticleSystem';
import { CurvedWorldEffect } from '../Effects/CurvedWorldEffect';
import { DNABackground } from './DNABackground';
const LazyComicPopupSystem = React.lazy(() => import('../Effects/ComicPopupSystem').then(m => ({ default: m.ComicPopupSystem })));
const LazyComicVFX = React.lazy(() => import('../Effects/ComicVFX').then(m => ({ default: m.default })));

export const SceneController: React.FC = () => {
  const status = useStore(s => s.status);
  const runKey = useStore(s => s.sessionStartTime);
  const speed = useStore(s => s.speed || 1.0);
  const showWorld = status !== GameStatus.MENU;
  const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

  useEffect(() => {
    if (showWorld) performance.mark('tolove:world-ready');
  }, [showWorld]);

  return (
    <>
      {/* The menu has no simulation callbacks to run. */}
      {!showWorld && <MenuBackdrop />}
      <LocalLeaderboardRecorder />
      {showWorld && <Suspense fallback={null}><PostProcessing /></Suspense>}
      {showWorld && <SpeedLinesEffect />}
      {showWorld && <Suspense fallback={null}><ParticleSystem /></Suspense>}
      {!isCoarsePointer && showWorld && <Suspense fallback={null}><LazyComicPopupSystem /></Suspense>}
      {!isCoarsePointer && showWorld && <Suspense fallback={null}><LazyComicVFX /></Suspense>}
      {showWorld && <GameLoopRunner />}
      {/* Keep the scene controller and its frame-driven systems mounted even if
          an environment, enemy, or remote-player asset suspends while loading. */}
      {showWorld && <Suspense fallback={null}><Environment /></Suspense>}
      {showWorld && <DNABackground />}
      {showWorld && <Suspense fallback={null}><LODController /></Suspense>}
      {showWorld && <Suspense fallback={null}><PlayerController key={runKey} visible={true} speed={speed} /></Suspense>}
      {showWorld && <Suspense fallback={null}><CameraController key={`camera-${runKey}`} /></Suspense>}
      {showWorld && <Suspense fallback={null}><FinishDirector key={`finish-${runKey}`} /></Suspense>}
      {showWorld && <WorldLevelManager key={`world-${runKey}`} />}
      {showWorld && <CurvedWorldEffect />}
      {showWorld && <Suspense fallback={null}><SlideKnockoutEffect key={`knockouts-${runKey}`} /></Suspense>}
      <Suspense fallback={null}><RemotePlayer /></Suspense>
    </>
  );
};

export default SceneController;
