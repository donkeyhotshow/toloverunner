/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * SceneController - Single physics instance, components read from store.
 * Physics is driven exclusively by WorldLevelManager -> World/hooks/useGamePhysics.
 * PlayerController is a pure renderer - reads position from store only.
 * EnhancedControls (mounted in App.tsx) owns all input handling.
 */

import React, { useEffect } from 'react';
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

export const SceneController: React.FC = () => {
  const status = useStore(s => s.status);
  const runKey = useStore(s => s.sessionStartTime);
  const speed = useStore(s => s.speed || 1.0);
  const showWorld = status !== GameStatus.MENU;

  useEffect(() => {
    if (showWorld) performance.mark('tolove:world-ready');
  }, [showWorld]);

  return (
    <>
      {/* The menu has no simulation callbacks to run. */}
      {!showWorld && <MenuBackdrop />}
      {showWorld && <GameLoopRunner />}
      {showWorld && <Environment />}
      {showWorld && <LODController />}
      {showWorld && <PlayerController key={runKey} visible={true} speed={speed} />}
      {showWorld && <CameraController key={`camera-${runKey}`} />}
      {showWorld && <FinishDirector key={`finish-${runKey}`} />}
      {showWorld && <WorldLevelManager key={`world-${runKey}`} />}
      {showWorld && <SlideKnockoutEffect key={`knockouts-${runKey}`} />}
      <RemotePlayer />
    </>
  );
};

export default SceneController;
