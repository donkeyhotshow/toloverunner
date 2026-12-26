/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ToLOVERunner V2 - Main App Component
 */

import React, { useEffect, useState, Suspense } from 'react';
import { debugLog } from './utils/debug';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { RUNNER_RETRY_PARAM } from './utils/runnerRecovery';

// Sentry is loaded dynamically to reduce initial bundle size

// Game Systems Context (DI for managers)
import { useGameSystems } from './infrastructure/context/GameSystemsContext';

// Debug globals registry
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
import { RenderDebugger } from './components/System/RenderDebugger';
import SceneController from './components/World/SceneController';

const SceneMountMarker: React.FC = () => {
  useEffect(() => {
    performance.mark('tolove:scene-mounted');
    // Keep the one-shot marker until the 3D scene actually committed, not just
    // until the entry module evaluated. This also covers errors during React mount.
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
import { AssetShowcase } from './components/Debug/AssetShowcase';
import { VintageOverlay } from './components/UI/VintageOverlay';
import { TutorialHint } from './components/UI/TutorialHint';
import { UIStack } from './components/UI/UIStack';
// import { MicroPlankton } from './components/Effects/MicroPlankton'; // Moved to Environment.tsx

import { useCursorHide } from './hooks/useCursorHide'; // 🎨 Cursor hiding
import { eventBus } from './utils/eventBus';
import { DebugRecorder } from './infrastructure/debug/DebugRecorder';
import { getGeometryPool } from './infrastructure/rendering/GeometryPool';
import { accessibility } from './core/accessibility/AccessibilityManager';


/**
 * Inner App component that uses GameSystems context
 */
const LazyAssetInspectorRoom = React.lazy(() => import('./components/Debug/AssetInspectorRoom').then(m => ({ default: m.AssetInspectorRoom })));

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
  // Heavy diagnostics are opt-in outside development to avoid production frame and memory overhead.
  const debugToolsEnabled = import.meta.env.DEV || new URLSearchParams(window.location.search).get('debug') === '1';

  // Single source of truth for scene readiness (see IMPROVEMENTS_BACKLOG 1.2)
  useEffect(() => {
    if (ready && loadingComplete) setGameSceneReady(true);
  }, [ready, loadingComplete, setGameSceneReady]);


  // Get game systems from context (DI)
  const { stabilityManager } = useGameSystems();

  // Initialize Game Store once on mount
  useEffect(() => {
    // Lazy load Sentry to reduce initial bundle size (monitoring-sentry chunk)
    if (import.meta.env.PROD && import.meta.env.VITE_SENTRY_DSN) {
      import('@sentry/browser').then((Sentry) => {
        Sentry.init({
          dsn: import.meta.env.VITE_SENTRY_DSN,
          environment: import.meta.env.VITE_ENV || 'production',
          release: import.meta.env.VITE_APP_VERSION || '2.4.0',
          tracesSampleRate: 0.1,
        });
      }).catch((err) => {
        console.warn('Failed to load Sentry:', err);
      });
    }

    let mounted = true;

    const t = requestAnimationFrame(() => {
      if (!mounted) return; // Guard: component unmounted before first frame
      init();
      setReady(true);
      stabilityManager.resetStabilityScore();
    });

    return () => {
      mounted = false;
      cancelAnimationFrame(t);
    };
  }, [init, stabilityManager]);

  // Cleanup debug globals on unmount
  useEffect(() => {
    return () => {
      // Clean up managers to prevent memory leaks
      getGeometryPool().stop();
      accessibility.dispose();
      clearDebugGlobals();
    };
  }, []);

  // Bridge window 'play-sound' CustomEvents -> typed EventBus 'system:play-sound'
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

  // F3 Key listener for debug toggle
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

  // Render Game Scene for Menu, Playing, Paused, etc.
  const mobileRenderer = window.matchMedia('(pointer: coarse)').matches;
  const showGameScene =
    status === GameStatus.MENU || // 🔥 ADDED: Show scene in menu
    status === GameStatus.PLAYING ||
    status === GameStatus.COUNTDOWN ||
    status === GameStatus.PAUSED ||
    status === GameStatus.FINISHING ||
    status === GameStatus.VICTORY ||
    status === GameStatus.GAME_OVER;

  // Hide cursor during gameplay
  // IMPORTANT: Hook must be BEFORE conditional return (React Rules of Hooks)
  const isAssetInspector = debugToolsEnabled && new URLSearchParams(window.location.search).get('room') === 'assets';
  useCursorHide(showGameScene && !isAssetInspector);

  if (isAssetInspector) {
    return <Suspense fallback={<div className="fixed inset-0 grid place-items-center bg-[#29182c] text-white">Завантаження 3D Inspector…</div>}><LazyAssetInspectorRoom /></Suspense>;
  }

  // Show enhanced loading screen until ready and loading complete
  if (!ready || !loadingComplete) {
    return <EnhancedLoadingScreen onComplete={() => setLoadingComplete(true)} />;
  }

  return (
    <div className="relative w-full h-screen supports-[height:100dvh]:h-dvh bg-[#000033] overflow-hidden select-none">

          {/* 📰 PAPER TEXTURE OVERLAY - Comic print effect */}
          <div className="paper-texture-overlay" style={status === GameStatus.PLAYING ? { opacity: 0.028 } : undefined} />

          {/* Gameplay textures are not needed for the menu's first paint. */}
          {(status === GameStatus.PLAYING || status === GameStatus.COUNTDOWN) && (
            <TexturePreloader />
          )}

          <UIStack>
            {/* UI Overlay */}
                        {debugToolsEnabled && showDebug && !zenMode && <FPSCounter />}

            {/* Debug overlay only if enabled via F3 or dev */}
            {debugToolsEnabled && showDebug && <DebugOverlay enabled={showDebug} position="top-left" />}

            <VintageOverlay />

          <Suspense fallback={null}>
            <Canvas
              data-testid="game-viewport"
              shadows={false}
              // Cap DPR to keep frame pacing stable on high-density displays.
              dpr={mobileRenderer ? 1 : [1, 1.5]}
              gl={{
                antialias: !mobileRenderer,
                alpha: false,
                stencil: false,
                depth: true,
                logarithmicDepthBuffer: false,
                powerPreference: 'high-performance',
                precision: 'highp',
                toneMapping: THREE.ACESFilmicToneMapping, // 🔥 ENABLED: Cinematic lighting
                toneMappingExposure: 1.0,
              }}
              // 🎥 P0: High Precision - 3000 far (increased for 2000 DRAW_DISTANCE) with LogDepthBuffer
              camera={{ position: [0, 3, 8], fov: 70, near: 0.1, far: 3000 }}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                zIndex: 1,
                // Own stacking context: nothing inside the WebGL canvas can climb above HUD/modal layers.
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

                scene.background = new THREE.Color('#29182c'); // Match horizon fog; avoid a dark disk at the open tunnel end
                // Keep the atmospheric fade behind the adaptive culling horizon.
                // This avoids a hard wall of fog and leaves room for distant silhouettes.
                scene.fog = new THREE.Fog('#29182c', 46, 250);

                // Enable color management
                THREE.ColorManagement.enabled = true;
                gl.outputColorSpace = THREE.SRGBColorSpace;

                // Register debug globals (only in dev, tree-shaken in prod)
                registerAllDebugGlobals({ gl, scene, camera });
              }}
            >
              {/* Render Debugger - respects F3 toggle */}
              {debugToolsEnabled && showDebug && <RenderDebugger visible={true} />}

              {/* Black Box Recorder for automated debugging */}
              {debugToolsEnabled && <DebugRecorder />}

              <RenderController />

              {/* AMBIENT PARTICLES moved to Environment.tsx */}


              {/* 🛤️ WORLD — base lights only when Environment.tsx is not yet mounted (MENU) */}
              {status === GameStatus.MENU && <ambientLight intensity={1.5} />}
              {status === GameStatus.MENU && <directionalLight position={[0, 10, 5]} intensity={2} />}

              {/* SceneController owns the active world effects and their lifecycle. */}

              {/* Comic popups remain lightweight and UI-only. */}


              {/* MENU RUNNER PREVIEW REMOVED */}

              {showGameScene && (
                <Suspense fallback={null}>
                  <SceneMountMarker />
                  <SceneController />
                </Suspense>
              )}

              {/* DynamicEvents mounts only when a run starts. */}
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

          {/* Asset Showcase Mode */}
          {debugToolsEnabled && status === GameStatus.SHOWCASE && (
            <Suspense fallback={null}>
              <Canvas
                shadows
                camera={{ position: [0, 2, 10], fov: 50 }}
                style={{ position: 'absolute', top: 0, left: 0, zIndex: 20 }}
              >
                <AssetShowcase />
              </Canvas>
            </Suspense>
          )}

          {/* Pause System (P / Escape keys) */}
          <PauseSystemController />

          {/* Browser Stability (Tab switching) */}
          <BrowserStabilityController />

          {/* DEV VERSION indicator - only if showDebug is on */}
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
              v2.4.0 | Status: {status}
            </div>
          )}
        </div>
  );
};

/**
 * Main App component — providers wrapped in AppProviders (GameSystems + error boundaries).
 */
function App() {
  return (
    <AppProviders>
      <AppContent />
    </AppProviders>
  );
}

export default App;
