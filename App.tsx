/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ToLOVERunner V2 - Main App Component
 */

import React, { useEffect, useState, Suspense } from 'react';
import { APP_VERSION } from './constants';
import { debugLog } from './utils/debug';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { RUNNER_RETRY_PARAM } from './utils/runnerRecovery';

import { useGameSystems } from './infrastructure/context/GameSystemsContext';

import {
  registerAllDebugGlobals,
  clearDebugGlobals,
} from './infrastructure/debug/registerDebugGlobals';

import { DynamicEvents } from './components/Gameplay/DynamicEvents';

import { FPSCounter } from './components/UI/FPSCounter';
import { EnhancedLoadingScreen } from './components/UI/EnhancedLoadingScreen';
import { useStore } from './store';
import { AppProviders } from './components/System/AppProviders';
import { TexturePreloader } from './components/System/TexturePreloader';
import { PauseSystemController } from './components/System/PauseSystem';
import { BrowserStabilityController } from './components/System/BrowserStability';
import { GameStatus } from './types';
import { DebugOverlay } from './components/UI/DebugOverlay';
import { RenderController } from './components/System/RenderController';
import SceneController from './components/World/SceneController';

const SceneMountMarker: React.FC = () => {
  useEffect(() => {
    performance.mark('tolove:scene-mounted');
    const url = new URL(window.location.href);
    if (url.searchParams.has(RUNNER_RETRY_PARAM)) {
      url.searchParams.delete(RUNNER_RETRY_PARAM);
      window.history.replaceState(window.history.state, '', url.href);
    }
    try {
      performance.measure('tolove:renderer-to-scene', 'tolove:renderer-ready', 'tolove:scene-mounted');
    } catch {
      // The renderer mark may be unavailable in test environments.
    }
  }, []);
  return null;
};

import { EnhancedControls } from './components/Input/EnhancedControls';
import { VintageOverlay } from './components/UI/VintageOverlay';
import { TutorialHint } from './components/UI/TutorialHint';
import { UIStack } from './components/UI/UIStack';

import { useCursorHide } from './hooks/useCursorHide';
import { eventBus } from './utils/eventBus';
import { DebugRecorder } from './infrastructure/debug/DebugRecorder';
import { getGeometryPool } from './infrastructure/rendering/GeometryPool';
import { logger } from './utils/logger';

const LazyAssetInspectorRoom = React.lazy(() => import('./components/Debug/AssetInspectorRoom').then(m => ({ default: m.AssetInspectorRoom })));
const LazyRenderDebugger = React.lazy(() => import('./components/System/RenderDebugger').then(m => ({ default: m.RenderDebugger })));
const LazyAssetShowcase = React.lazy(() => import('./components/Debug/AssetShowcase').then(m => ({ default: m.AssetShowcase })));

const AppContent: React.FC = () => {
  const init = useStore((s) => s.init);
  const status = useStore((s) => s.status);
  const sessionStartTime = useStore((s) => s.sessionStartTime);
  const showDebug = useStore((s) => s.showDebug);
  const toggleDebug = useStore((s) => s.toggleDebug);
  const setGameSceneReady = useStore((s) => s.setGameSceneReady);
  const zenMode = useStore((s) => s.zenMode);

  const [ready, setReady] = useState(false);
  const [loadingComplete, setLoadingComplete] = useState(false);
  const debugToolsEnabled = import.meta.env.DEV || new URLSearchParams(window.location.search).get('debug') === '1';

  useEffect(() => {
    if (ready && loadingComplete) setGameSceneReady(true);
  }, [ready, loadingComplete, setGameSceneReady]);

  const { stabilityManager } = useGameSystems();

  useEffect(() => {
    if (import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN) {
      import('@sentry/browser').then((Sentry) => {
        Sentry.init({
          dsn: import.meta.env.VITE_SENTRY_DSN,
          environment: import.meta.env.VITE_ENV || 'production',
          release: APP_VERSION,
          tracesSampleRate: 0.1,
        });
      }).catch((err) => {
        logger.warn('Failed to load Sentry:', err);
      });
    }

    let mounted = true;

    const t = requestAnimationFrame(() => {
      if (!mounted) return; // Guard unmount before the first animation frame.
      init();
      setReady(true);
      stabilityManager.resetStabilityScore();
    });

    return () => {
      mounted = false;
      cancelAnimationFrame(t);
    };
  }, [init, stabilityManager]);

  useEffect(() => {
    return () => {
      getGeometryPool().stop();
      clearDebugGlobals();
    };
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ sound: string; volume?: number; pitch?: number } | undefined>;
      const detail = custom.detail || { sound: 'levelUp' };
      if (!detail.sound) return;
      eventBus.emit('system:play-sound', detail);
    };
    window.addEventListener('play-sound', handler as EventListener);
    return () => window.removeEventListener('play-sound', handler as EventListener);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (debugToolsEnabled && e.key === 'F3') {
        e.preventDefault();
        toggleDebug();
        debugLog('Toggle Debug Panels:', !showDebug);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleDebug, showDebug, debugToolsEnabled]);

  const mobileRenderer = window.matchMedia('(pointer: coarse)').matches;
  const showGameScene =
    status === GameStatus.MENU ||
    status === GameStatus.PLAYING ||
    status === GameStatus.COUNTDOWN ||
    status === GameStatus.PAUSED ||
    status === GameStatus.FINISHING ||
    status === GameStatus.VICTORY ||
    status === GameStatus.GAME_OVER;

  // IMPORTANT: Keep this hook above every conditional return (React Rules of Hooks).
  const isAssetInspector = debugToolsEnabled && new URLSearchParams(window.location.search).get('room') === 'assets';
  useCursorHide(showGameScene && !isAssetInspector);

  if (isAssetInspector) {
    return <Suspense fallback={<div className="fixed inset-0 grid place-items-center bg-[#29182c] text-white">Завантаження 3D Inspector…</div>}><LazyAssetInspectorRoom /></Suspense>;
  }

  if (!ready || !loadingComplete) {
    return <EnhancedLoadingScreen onComplete={() => setLoadingComplete(true)} />;
  }

  return (
    <div className="relative w-full h-screen supports-[height:100dvh]:h-dvh bg-[#000033] overflow-hidden select-none">

          <div className="paper-texture-overlay" style={status === GameStatus.PLAYING ? { opacity: 0.028 } : undefined} />

          {(status === GameStatus.PLAYING || status === GameStatus.COUNTDOWN) && (
            <TexturePreloader />
          )}

          <UIStack>
                        {debugToolsEnabled && showDebug && !zenMode && <FPSCounter />}

            {debugToolsEnabled && showDebug && <DebugOverlay enabled={showDebug} position="top-left" />}

            <VintageOverlay />

          <Suspense fallback={null}>
            <Canvas
              data-testid="game-viewport"
              shadows={false}
              dpr={mobileRenderer ? 1 : [1, 1.5]}
              gl={{
                antialias: true,
                alpha: false,
                stencil: false,
                depth: true,
                logarithmicDepthBuffer: false,
                powerPreference: 'high-performance',
                precision: 'highp',
                toneMapping: THREE.ACESFilmicToneMapping,
                toneMappingExposure: 1.0,
              }}
              camera={{ position: [0, 3, 8], fov: 70, near: 0.1, far: 3000 }}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                zIndex: 1,
                // Keep canvas stacking below HUD and modal layers.
                isolation: 'isolate',
              }}
              frameloop={status === GameStatus.MENU || status === GameStatus.PAUSED || status === GameStatus.SHOP ? "demand" : "always"}
              onCreated={({ scene, camera, gl }) => {
                performance.mark('tolove:renderer-ready');
                debugLog('Canvas created - renderer ready');
                document.documentElement.dataset.renderReady = 'true';
                window.dispatchEvent(new CustomEvent('tolove:renderer-ready'));

                const canvas = gl.domElement;
                const handleContextLost = (event: Event) => {
                  event.preventDefault();
                  debugLog('WebGL context lost; waiting for browser recovery');
                };
                const handleContextRestored = () => {
                  gl.setPixelRatio(mobileRenderer ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
                  gl.resetState();
                  debugLog('WebGL context restored');
                };
                if (canvas) {
                  canvas.dataset.testid = 'game-canvas';
                  canvas.addEventListener('webglcontextlost', handleContextLost, false);
                  canvas.addEventListener('webglcontextrestored', handleContextRestored, false);
                }

                scene.background = new THREE.Color('#3a253c');
                scene.fog = new THREE.Fog('#3a253c', 52, 265);

                THREE.ColorManagement.enabled = true;
                gl.outputColorSpace = THREE.SRGBColorSpace;

                registerAllDebugGlobals({ gl, scene, camera });
              }}
            >
              {debugToolsEnabled && showDebug && <LazyRenderDebugger visible={true} />}

              {debugToolsEnabled && <DebugRecorder />}

              <RenderController />

              {status === GameStatus.MENU && <ambientLight intensity={1.5} />}
              {status === GameStatus.MENU && <directionalLight position={[0, 10, 5]} intensity={2} />}

              {showGameScene && (
                <Suspense fallback={null}>
                  <SceneMountMarker />
                  <SceneController />
                </Suspense>
              )}

              {(status === GameStatus.PLAYING || status === GameStatus.COUNTDOWN) && (
                <Suspense fallback={null}>
                  <DynamicEvents />
                </Suspense>
              )}

              <EnhancedControls />
            </Canvas>
          </Suspense>
        </UIStack>

          {status === GameStatus.PLAYING && <TutorialHint key={sessionStartTime} />}

          {debugToolsEnabled && status === GameStatus.SHOWCASE && (
            <Suspense fallback={null}>
              <Canvas
                shadows
                camera={{ position: [0, 2, 10], fov: 50 }}
                style={{ position: 'absolute', top: 0, left: 0, zIndex: 20 }}
              >
                <LazyAssetShowcase />
              </Canvas>
            </Suspense>
          )}

          <PauseSystemController />

          <BrowserStabilityController />

          {debugToolsEnabled && showDebug && (
            <div
              style={{
                position: 'absolute',
                top: 10,
                right: 10,
                color: '#0f0',
                fontSize: '10px',
                pointerEvents: 'none',
                zIndex: 9999,
              }}
            >
              v{APP_VERSION} | Status: {status}
            </div>
          )}
        </div>
  );
};

function App() {
  return (
    <AppProviders>
      <AppContent />
    </AppProviders>
  );
}

export default App;
