import React, { useRef } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../../../store';
import { eventBus } from '../../../utils/eventBus';
import { GameStatus } from '../../../types';

export const MobileControls: React.FC = () => {
    const jumpPointer = useRef<number | null>(null);
    const finishJump = (event: React.PointerEvent<HTMLButtonElement>) => {
        if (jumpPointer.current !== event.pointerId) return;
        jumpPointer.current = null;
        useStore.getState().stopJump();
    };
    const active = () => useStore.getState().status === GameStatus.PLAYING;
    const move = (direction: number) => {
        if (!active()) return;
        const store = useStore.getState();
        const edge = Math.floor(store.laneCount / 2);
        store.setLocalPlayerState({ lane: Math.max(-edge, Math.min(edge, store.localPlayerState.lane + direction)) });
    };
    const stopSlide = () => eventBus.emit('player:stop_slide', undefined);
    const button = 'h-12 w-12 sm:h-14 sm:w-14 bg-[#d5e8ff] text-[#151731] rounded-xl border-[2.5px] border-black shadow-[2px_3px_0_#04030a] grid place-items-center touch-none select-none active:bg-[#7eeadb] focus-visible:outline-2 focus-visible:outline-cyan-300';

    return (
        <div
            data-testid="touch-controls"
            className="absolute left-0 right-0 px-3 flex justify-between pointer-events-none [@media(pointer:fine)]:hidden"
            style={{ bottom: 'max(12px, env(safe-area-inset-bottom))' }}
        >
            <div className="flex gap-2 pointer-events-auto">
              <button type="button" aria-label="Ліворуч" data-testid="touch-left" className={button} onClick={() => move(-1)}><ChevronLeft aria-hidden /></button>
              <button type="button" aria-label="Праворуч" data-testid="touch-right" className={button} onClick={() => move(1)}><ChevronRight aria-hidden /></button>
            </div>
            <div className="flex gap-2 pointer-events-auto">
              <button type="button" aria-label="Стрибок" data-testid="touch-jump" className={button}
                  onPointerDown={e => {
                      if (!active() || jumpPointer.current !== null) return;
                      jumpPointer.current = e.pointerId;
                      e.currentTarget.setPointerCapture?.(e.pointerId);
                      useStore.getState().jump();
                  }}
                  onPointerUp={finishJump}
                  onPointerCancel={finishJump}
                  onLostPointerCapture={finishJump}
                  onClick={e => { if (e.detail === 0 && active()) { useStore.getState().jump(); useStore.getState().stopJump(); } }}
              ><ArrowUp aria-hidden /></button>
              <button type="button" aria-label="Ковзання" data-testid="touch-slide" className={button}
                  onPointerDown={e => {
                       if (!active()) return;
                       e.currentTarget.setPointerCapture?.(e.pointerId);
                       eventBus.emit('player:slide_input', { pulse: false });
                  }}
                  onPointerUp={stopSlide} onPointerCancel={stopSlide} onLostPointerCapture={stopSlide}
                  onKeyDown={e => { if ((e.key === ' ' || e.key === 'Enter') && active()) { e.preventDefault(); eventBus.emit('player:slide_input', { pulse: false }); } }}
                  onKeyUp={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stopSlide(); } }}
                  onBlur={stopSlide}
              ><ArrowDown aria-hidden /></button>
            </div>
        </div>
    );
};
