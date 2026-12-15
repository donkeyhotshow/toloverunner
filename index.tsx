import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import * as THREE from 'three';

// Sentry will be initialized in App.tsx to avoid double initialization

const reportBootstrapError = (kind: string, detail: unknown) => {
  console.error(`[ToLOVE Runner] ${kind}`, detail);
};

window.addEventListener('error', (event) => {
  reportBootstrapError('Unhandled runtime error', event.error ?? event.message);
});
window.addEventListener('unhandledrejection', (event) => {
  reportBootstrapError('Unhandled promise rejection', event.reason);
});

// Configure THREE.js globally before any renderers are created
THREE.ColorManagement.enabled = true;

// Dev-only diagnostics: emit as debug-level logs and only in dev builds.
if (import.meta.env?.DEV) {
    console.debug && console.debug('React version:', React.version);
    console.debug && console.debug('Scheduler loaded:', typeof (window as Window & { scheduler?: unknown }).scheduler);
}

const rootElement = document.getElementById('root');

if (rootElement) {
  // Drop the one-shot recovery marker once the entry module loaded.
  const url = new URL(window.location.href);
  if (url.searchParams.has('_runner_boot')) {
    url.searchParams.delete('_runner_boot');
    window.history.replaceState(window.history.state, '', url.href);
  }
  const root = createRoot(rootElement);
  root.render(<App />);
}

// PWA: Service Worker регистрируется автоматически через vite-plugin-pwa (один источник)
