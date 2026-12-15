/**
 * @license SPDX-License-Identifier: Apache-2.0
 *
 * Lightweight first-run tutorial overlay.
 * Shows for ~8s after PLAYING starts (once per browser via localStorage).
 */

import React, { useEffect, useState } from 'react';
import { useStore } from '../../../store';
import { GameStatus } from '../../../types';

const STORAGE_KEY = 'tolove_tutorial_seen_v2';
const VISIBLE_MS = 11300;

export const TutorialHint: React.FC = () => {
  const status = useStore((s) => s.status);
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    // Outside PLAYING the render guard below already hides the overlay
    if (status !== GameStatus.PLAYING) return;
    try {
      if (localStorage.getItem(STORAGE_KEY) === '1') return;
    } catch {
      // ignore private mode
    }
    const t0 = window.setTimeout(() => {
      setVisible(true);
      setStep(0);
    }, 0);
    const t1 = window.setTimeout(() => setStep(1), 2800);
    const t2 = window.setTimeout(() => setStep(2), 5600);
    const t3 = window.setTimeout(() => setStep(3), 8200);
    const t4 = window.setTimeout(() => {
      setVisible(false);
      try {
        localStorage.setItem(STORAGE_KEY, '1');
      } catch {
        /* noop */
      }
    }, VISIBLE_MS);
    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, [status]);

  if (!visible || status !== GameStatus.PLAYING) return null;

  const lines = [
    { title: 'Смуги', body: 'A / D або ← → — зміна смуги', touch: 'Свайп або кнопки ← →' },
    { title: 'Стрибок', body: 'Space / W / ↑ — стрибок (подвійний у повітрі)', touch: '↑ для стрибка, ще раз у повітрі' },
    { title: 'Ковзання', body: 'S / ↓ — ковзання під бар’єром', touch: '↓ щоб проковзнути під бар’єром' },
    { title: 'Жовті бактерії', body: 'Збивай жовтих крихіток підкатом: S / ↓', touch: 'Збий жовту крихітку кнопкою ↓' },
  ] as const;
  const current = lines[step] ?? lines[0];

  return (
    <div
      className="absolute bottom-20 left-1/2 -translate-x-1/2 pointer-events-none"
      style={{ zIndex: 60 }}
    >
      <div
        className="px-3 py-2 rounded-xl text-center"
        style={{
          background: 'rgba(10, 0, 20, 0.78)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(255,255,255,0.1)',
          width: 'max-content',
          maxWidth: 'calc(100vw - 32px)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.45)',
        }}
      >
        <div
          style={{
            fontSize: 11,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: 'rgba(255, 200, 150, 0.75)',
            marginBottom: 4,
          }}
        >
          {current.title}
        </div>
        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.95)', fontWeight: 600 }}>
          <span className="[@media(pointer:coarse)]:hidden">{current.body}</span>
          <span className="hidden [@media(pointer:coarse)]:inline">{current.touch}</span>
        </div>
        <div
          style={{
            marginTop: 8,
            display: 'flex',
            gap: 6,
            justifyContent: 'center',
          }}
        >
          {lines.map((_, i) => (
            <span
              key={i}
              style={{
                width: 6,
                height: 6,
                borderRadius: 99,
                background: i === step ? '#FFD700' : 'rgba(255,255,255,0.25)',
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default TutorialHint;
