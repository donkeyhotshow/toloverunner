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
  const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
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
      aria-live="assertive"
      data-testid="runner-tutorial-hint"
      data-action={action}
      data-success={success ? 'true' : 'false'}
      style={{
        position: 'absolute',
        zIndex: 120,
        left: isCoarsePointer ? 'max(14px, env(safe-area-inset-left))' : 'auto',
        right: isCoarsePointer ? 'auto' : 'max(14px, env(safe-area-inset-right))',
        bottom: 'max(22px, env(safe-area-inset-bottom))',
        transform: 'none',
        width: '52px',
        height: '52px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 0,
        padding: '2px',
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
          width: 44,
          height: 44,
          flex: '0 0 44px',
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
      <span style={{ display: 'none', gap: 3 }}>
        <strong style={{ fontSize: 15, lineHeight: 1.1, letterSpacing: '.04em' }}>
          {success ? 'ЧУДОВО!' : copy.title}
        </strong>
        <span style={{ fontSize: 13, fontWeight: 700, opacity: .82 }}>
          {success ? 'Так тримати' : copy.hint}
        </span>
      </span>
    </div>
  );
};
