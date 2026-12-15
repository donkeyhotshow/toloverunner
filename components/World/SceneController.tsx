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
import { GameLoopRunner } from '../System/GameLoopRunner';
import { RemotePlayer } from './RemotePlayer';
import { ParallaxTunnel } from './ParallaxTunnel';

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
      {showWorld && <GameLoopRunner />}
      {showWorld && <ParallaxTunnel key={`tunnel-${runKey}`} />}
      {showWorld && <Environment />}
      {showWorld && <PlayerController key={runKey} visible={true} speed={speed} />}
      {showWorld && <CameraController key={`camera-${runKey}`} />}
      {showWorld && <WorldLevelManager key={`world-${runKey}`} />}
      <RemotePlayer />
    </>
  );
};

export default SceneController;
