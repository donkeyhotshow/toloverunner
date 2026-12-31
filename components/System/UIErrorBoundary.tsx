/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * UIErrorBoundary - Error boundary for HTML/UI context
 */

import React, { ReactNode, ErrorInfo } from 'react';
import { ShieldAlert, RotateCcw, Download, FileJson } from 'lucide-react';
import { downloadDebugData, downloadRawDebugData } from '../../infrastructure/debug/DebugRecorder';
import { canRetryModuleLoad, errorDetails, freshRunnerURL, isModuleLoadError } from '../../utils/runnerRecovery';
import * as Sentry from '@sentry/browser';
import { logger } from '../../utils/logger';

interface Props {
    children?: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

export class UIErrorBoundary extends React.Component<Props, State> {
    declare props: Readonly<Props>;

    public state: State = {
        hasError: false,
        error: null
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        const details = errorDetails(error);
        window.__TOLOVERUNNER_RECORDER__?.captureError(error);
        logger.error("UI Error:", error, errorInfo);

        if (canRetryModuleLoad(details.message, window.location.href, navigator.onLine !== false)) {
            this.handleReload();
        }

        // Report to Sentry
        if (import.meta.env.PROD) {
            Sentry.captureException(error, {
                tags: {
                    component: 'UIErrorBoundary',
                    errorBoundary: 'ui',
                    errorInfo: errorInfo.componentStack,
                    timestamp: new Date().toISOString(),
                },
            });
        }
    }

    public handleReload = () => {
        window.location.replace(freshRunnerURL(window.location.href));
    }

    public render(): ReactNode {
        if (this.state.hasError) {
            const details = errorDetails(this.state.error);
            const graphicsUnavailable = /Error creating WebGL context/i.test(details.message);
            const moduleUnavailable = isModuleLoadError(details.message);
            return (
                <div className="fixed inset-0 bg-black z-[9999] flex items-center justify-center p-4">
                    <div className="bg-gray-900 border border-red-500/50 rounded-2xl p-8 max-w-md w-full text-center shadow-[0_0_50px_rgba(255,0,0,0.2)]">
                        <ShieldAlert className="w-16 h-16 text-red-500 mx-auto mb-6" />
                        <h1 className="text-2xl font-bold text-white mb-2 font-cyber">{graphicsUnavailable ? "Не вдалося запустити 3D-графіку" : "Не вдалося запустити гру"}</h1>
                        <p className="text-gray-400 mb-6 font-mono text-sm">
                            {graphicsUnavailable
                                ? "Для гри потрібен WebGL. Відкрийте гру у звичайній вкладці Safari або Chrome й спробуйте ще раз."
                                : moduleUnavailable
                                    ? "Не вдалося завантажити файли гри. Спробуйте отримати свіжу версію."
                                    : "Спробуйте оновити сторінку. Якщо помилка повториться, можна зберегти звіт."}
                        </p>
                        <div className="bg-black/50 p-4 rounded-lg mb-6 text-left overflow-auto max-h-32">
                            <code className="text-red-400 text-xs font-mono">
                                {details.message}
                            </code>
                        </div>

                        <div className="flex flex-col gap-3">
                            <button
                                onClick={this.handleReload}
                                className="w-full py-4 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl flex items-center justify-center transition-colors shadow-lg"
                            >
                                <RotateCcw className="mr-2 w-5 h-5" /> {graphicsUnavailable ? "Спробувати ще раз" : "Оновити сторінку"}
                            </button>

                            <button
                                onClick={() => downloadDebugData(this.state.error)}
                                className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold rounded-xl flex items-center justify-center transition-colors border border-white/5"
                            >
                                <Download className="mr-2 w-4 h-4" /> Зберегти звіт
                            </button>

                            {(import.meta.env.DEV || new URLSearchParams(window.location.search).get('debug') === '1') && (
                                <button
                                    onClick={() => downloadRawDebugData(this.state.error)}
                                    className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 font-bold rounded-xl flex items-center justify-center transition-colors border border-white/5"
                                >
                                    <FileJson className="mr-2 w-4 h-4" /> Зберегти звіт зі скриншотами
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default UIErrorBoundary;
