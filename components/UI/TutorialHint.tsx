import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../../store';
import { GameStatus } from '../../types';

type TutorialAction = 'jump' | 'slide' | 'dodge';
type SwipeDirection = 'left' | 'right' | 'up' | 'down';

const ACTION_COPY: Record<TutorialAction, { title: string; hint: string; symbol: string }> = {
  jump: { title: 'ПЕРЕСТРИБНИ!', hint: 'Свайпни вгору', symbol: '↑' },
  slide: { title: 'ПРИСЯДЬ!', hint: 'Свайпни вниз', symbol: '↓' },
  dodge: { title: 'УХИЛИСЬ!', hint: 'Свайпни вбік', symbol: '↔' },
};

function matchesAction(action: TutorialAction, direction: SwipeDirection): boolean {
  if (action === 'jump') return direction === 'up';
  if (action === 'slide') return direction === 'down';
  return direction === 'left' || direction === 'right';
}

/** One-shot, non-blocking first-hazard tutorial with direct swipe feedback. */
export const TutorialHint: React.FC = () => {
  const status = useStore(state => state.status);
  const [action, setAction] = useState<TutorialAction | null>(null);
  const [success, setSuccess] = useState(false);
  const actionRef = useRef<TutorialAction | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const clearTimers = () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (successTimeoutRef.current) clearTimeout(successTimeoutRef.current);
      timeoutRef.current = null;
      successTimeoutRef.current = null;
    };

    const hide = () => {
      clearTimers();
      actionRef.current = null;
      setAction(null);
      setSuccess(false);
    };

    const onHint = (event: Event) => {
      const detail = (event as CustomEvent<{ action?: string }>).detail;
      if (detail?.action !== 'jump' && detail?.action !== 'slide' && detail?.action !== 'dodge') return;
      clearTimers();
      actionRef.current = detail.action;
      setSuccess(false);
      setAction(detail.action);
      timeoutRef.current = setTimeout(hide, 5200);
    };

    const onSwipe = (event: Event) => {
      const detail = (event as CustomEvent<{ direction?: string }>).detail;
      const activeAction = actionRef.current;
      if (!activeAction || !detail?.direction) return;
      if (!['left', 'right', 'up', 'down'].includes(detail.direction)) return;
      if (!matchesAction(activeAction, detail.direction as SwipeDirection)) return;
      clearTimers();
      setSuccess(true);
      if (activeAction === 'jump') {
        actionRef.current = null;
        setAction(null);
        setSuccess(false);
        return;
      }
      successTimeoutRef.current = setTimeout(() => {
        actionRef.current = null;
        setAction(null);
        setSuccess(false);
        successTimeoutRef.current = null;
      }, 350);
    };

    window.addEventListener('tolove:tutorial-hint', onHint);
    window.addEventListener('tolove:tutorial-swipe', onSwipe);
    return () => {
      window.removeEventListener('tolove:tutorial-hint', onHint);
      window.removeEventListener('tolove:tutorial-swipe', onSwipe);
      clearTimers();
    };
  }, []);

  if (status !== GameStatus.PLAYING || !action) return null;
  const copy = ACTION_COPY[action];

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="runner-tutorial-hint"
      data-action={action}
      data-success={success ? 'true' : 'false'}
      style={{
        position: 'absolute',
        zIndex: 120,
        left: '50%',
        bottom: 'max(84px, calc(env(safe-area-inset-bottom, 0px) + 84px))',
        transform: 'translateX(-50%)',
        width: 'min(236px, calc(100vw - 32px))',
        minHeight: '64px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: '10px',
        padding: '8px 12px',
        border: '2px solid #21142c',
        borderRadius: 16,
        background: success ? '#d8ff7a' : '#fff3cf',
        color: '#21142c',
        boxShadow: '0 5px 0 #21142c, 0 10px 24px #0007',
        fontFamily: 'inherit',
        pointerEvents: 'none',
        textAlign: 'center',
        transition: 'background 140ms ease, opacity 140ms ease',
      }}
    >
      <style>{`
        @keyframes runner-tutorial-swipe {
          0%, 100% { transform: translateY(5px) scale(.94); opacity: .72; }
          50% { transform: translateY(-7px) scale(1.08); opacity: 1; }
        }
        @media (prefers-reduced-motion: reduce) {
          .runner-tutorial-arrow { animation: none !important; }
        }
      `}</style>
      <span
        className="runner-tutorial-arrow"
        aria-hidden="true"
        style={{
          display: 'grid',
          placeItems: 'center',
          width: 42,
          height: 42,
          flex: '0 0 42px',
          borderRadius: 12,
          background: '#21142c',
          color: '#fff3cf',
          fontSize: action === 'dodge' ? 34 : 40,
          fontWeight: 900,
          lineHeight: 1,
          animation: success ? 'none' : 'runner-tutorial-swipe 650ms ease-in-out infinite',
        }}
      >
        {success ? '✓' : copy.symbol}
      </span>
      <span style={{ display: 'flex', minWidth: 0, flexDirection: 'column', alignItems: 'flex-start', gap: 3, textAlign: 'left' }}>
        <strong data-testid="runner-tutorial-title" style={{ fontSize: 14, lineHeight: 1.1, letterSpacing: '.035em' }}>
          {success ? 'ЧУДОВО!' : copy.title}
        </strong>
        <span data-testid="runner-tutorial-instruction" style={{ fontSize: 12, lineHeight: 1.2, fontWeight: 700, opacity: .86 }}>
          {success ? 'Так тримати' : copy.hint}
        </span>
      </span>
    </div>
  );
};
