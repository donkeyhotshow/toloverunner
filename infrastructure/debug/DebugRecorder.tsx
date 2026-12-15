/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * DebugRecorder - "Black Box" recorder for game sessions
 *
 * Features:
 * - Captures console logs (log, warn, error)
 * - Captures application state snapshots
 * - Captures performance metrics (FPS, memory)
 * - Takes periodic screenshots of the canvas
 * - Stores data in memory for download on crash
 */

import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { errorDetails } from '../../utils/runnerRecovery';

interface DebugRecording {
    logs: { type: string; message: string; timestamp: string }[];
    stateSnapshots: { type: string; data: Record<string, unknown>; timestamp: string }[];
    performanceMetrics: { fps: number; memory: number; timestamp: string }[];
    screenshots: { data: string; timestamp: string }[];
    errors: { message: string; stack?: string; timestamp: string }[];
    entryScript?: string;
    startTime: string;
    endTime?: string;
}

// Global persistence for access from ErrorBoundary after unmount
declare global {
    interface Window {
        __TOLOVERUNNER_RECORDER__?: {
            getData: () => DebugRecording;
            clear: () => void;
            captureError: (error: Error) => void;
            captureState: (type: string, data: Record<string, unknown>) => void;
        };
    }
}

const freshRecording = (): DebugRecording => ({
    logs: [],
    stateSnapshots: [],
    performanceMetrics: [],
    screenshots: [],
    errors: [],
    entryScript: Array.from(document.querySelectorAll<HTMLScriptElement>('script[type="module"][src]'))
        .map(script => new URL(script.src).pathname).find(path => path.startsWith('/assets/index-')),
    startTime: new Date().toISOString(),
});

const MAX_SCREENSHOTS = 100;
const MAX_LOGS = 500;
const MAX_STATE_SNAPSHOTS = 50;
const MAX_PERFORMANCE_METRICS = 100;

export const DebugRecorder: React.FC = () => {
    const { gl } = useThree();
    const status = useStore(s => s.status);
    const distance = useStore(s => s.distance);
    const speed = useStore(s => s.speed);
    const score = useStore(s => s.score);
    const combo = useStore(s => s.combo);
    const lives = useStore(s => s.lives);
    const lastScreenshotTime = useRef(0);
    const lastStateCaptureTime = useRef(0);
    const lastMetricsCaptureTime = useRef(0);
    const fpsHistory = useRef<number[]>([]);
    const recordingRef = useRef<DebugRecording | null>(null);
    const recording = recordingRef.current ??= freshRecording();

    const isRecording = status === GameStatus.PLAYING || status === GameStatus.COUNTDOWN;

    // 0. Error handler for global errors
    useEffect(() => {
        const handleError = (event: ErrorEvent) => {
            recording.errors.push({
                message: event.message,
                stack: event.error?.stack,
                timestamp: new Date().toISOString()
            });
        };

        const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
            recording.errors.push({
                message: `Unhandled Promise Rejection: ${event.reason}`,
                stack: event.reason?.stack,
                timestamp: new Date().toISOString()
            });
        };

        window.addEventListener('error', handleError);
        window.addEventListener('unhandledrejection', handleUnhandledRejection);

        return () => {
            window.removeEventListener('error', handleError);
            window.removeEventListener('unhandledrejection', handleUnhandledRejection);
        };
    }, [recording]);

    // 1. Console Monkey-patching
    useEffect(() => {
        const originalLog = console.log;
        const originalWarn = console.warn;
        const originalError = console.error;

        const capture = (type: string, args: unknown[]) => {
            const message = args.map((arg) => errorDetails(arg).message).join(' ');

            const entry = { type, message, timestamp: new Date().toISOString() };
            recording.logs.push(entry);
            
            if (recording.logs.length > MAX_LOGS) {
                recording.logs.shift();
            }
        };

        console.log = (...args) => {
            capture('log', args);
            originalLog(...args);
        };
        console.warn = (...args) => {
            capture('warn', args);
            originalWarn(...args);
        };
        console.error = (...args) => {
            capture('error', args);
            originalError(...args);
        };

        return () => {
            console.log = originalLog;
            console.warn = originalWarn;
            console.error = originalError;
        };
    }, [recording]);

    // 2. Periodic Screenshots, State Capture and Performance Metrics
    useFrame((state, delta) => {
        if (!isRecording) return;
        
        const now = state.clock.elapsedTime;
        
        // Capture state every 5 seconds
        if (now - lastStateCaptureTime.current >= 5) {
            const stateSnapshot = {
                type: 'game_state',
                data: {
                    status,
                    distance: Math.round(distance),
                    speed: Math.round(speed * 100) / 100,
                    score,
                    combo,
                    lives,
                    timestamp: now
                },
                timestamp: new Date().toISOString()
            };
            recording.stateSnapshots.push(stateSnapshot);
            
            if (recording.stateSnapshots.length > MAX_STATE_SNAPSHOTS) {
                recording.stateSnapshots.shift();
            }
            lastStateCaptureTime.current = now;
        }

        // Capture performance metrics every 1 second
        if (now - lastMetricsCaptureTime.current >= 1) {
            const fps = delta > 0 ? Math.round(1 / delta) : 60;
            fpsHistory.current.push(fps);
            if (fpsHistory.current.length > 10) {
                fpsHistory.current.shift();
            }
            const avgFps = fpsHistory.current.reduce((a, b) => a + b, 0) / fpsHistory.current.length;
            
            // Get memory usage if available
            let memoryUsage = 0;
            if ('memory' in performance) {
                const mem = (performance as unknown as { memory: { usedJSHeapSize: number } }).memory;
                memoryUsage = Math.round(mem.usedJSHeapSize / (1024 * 1024)); // MB
            }

            recording.performanceMetrics.push({
                fps: Math.round(avgFps),
                memory: memoryUsage,
                timestamp: new Date().toISOString()
            });

            if (recording.performanceMetrics.length > MAX_PERFORMANCE_METRICS) {
                recording.performanceMetrics.shift();
            }
            lastMetricsCaptureTime.current = now;
        }
        
        // Periodic Screenshots (every 3 seconds)
        if (now - lastScreenshotTime.current >= 3) {
            try {
                // toDataURL must be called in the same frame as render
                const data = gl.domElement.toDataURL('image/jpeg', 0.5);
                
                recording.screenshots.push({
                    data,
                    timestamp: new Date().toISOString()
                });

                if (recording.screenshots.length > MAX_SCREENSHOTS) {
                    recording.screenshots.shift();
                }
                lastScreenshotTime.current = now;
            } catch (err) {
                // Silently fail to avoid loop
                console.debug('Screenshot capture failed:', err);
            }
        }
    });

    // 3. Expose to Window
    useEffect(() => {
        window.__TOLOVERUNNER_RECORDER__ = {
            getData: () => ({
                ...recording,
                endTime: new Date().toISOString()
            }),
            clear: () => {
                Object.assign(recording, freshRecording());
                fpsHistory.current = [];
            },
            captureError: (error: Error) => {
                recording.errors.push({
                    ...errorDetails(error),
                    timestamp: new Date().toISOString()
                });
            },
            captureState: (type: string, data: Record<string, unknown>) => {
                recording.stateSnapshots.push({
                    type,
                    data,
                    timestamp: new Date().toISOString()
                });
                if (recording.stateSnapshots.length > MAX_STATE_SNAPSHOTS) {
                    recording.stateSnapshots.shift();
                }
            }
        };

        return () => {
            // We keep it on window for ErrorBoundary access
        };
    }, [recording]);

    return null; // Visual-less component
};

function downloadReport(includeScreenshots: boolean, crash?: unknown) {
    const captured = window.__TOLOVERUNNER_RECORDER__?.getData() ?? freshRecording();
    const errors = captured.errors.slice(-30);
    if (crash != null) {
        const detail = errorDetails(crash);
        if (!errors.some(error => error.message === detail.message && error.stack === detail.stack)) {
            errors.push({ ...detail, timestamp: new Date().toISOString() });
        }
    }
    const report = includeScreenshots ? { ...captured, errors } : {
        ...captured,
        errors,
        screenshots: [],
        logs: captured.logs.slice(-100),
        performanceMetrics: captured.performanceMetrics.slice(-50),
        stateSnapshots: captured.stateSnapshots.slice(-20),
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `toloverunner-debug${includeScreenshots ? '-full' : ''}-${new Date().toISOString().replace(/:/g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Safari may start reading the Blob after the click handler returns.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export const downloadDebugData = (crash?: unknown) => downloadReport(false, crash);
export const downloadRawDebugData = (crash?: unknown) => downloadReport(true, crash);
