import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Vector3, type Group } from 'three';
import { useStore } from '../../store';
import { eventBus } from '../../utils/eventBus';
import { useReducedMotion } from 'framer-motion';
import { GameStatus } from '../../types';
import { visualDelta } from '../../utils/visualTime';

/**
 * ComicPopupSystem - Visual Onomatopoeia
 * Manages floating text for "СТРИБОК!", "РИВОК!", "ШЛЬОП!", etc.
 * Popups arc toward upper-left/right corners with jitter and fade-out.
 */

interface Popup {
    id: number;
    text: string;
    position: Vector3;
    color: string;
    scale: number;
    velocity: Vector3;
    rotation: number;
}

const FADE_START = 0.35; // life value below which fade begins (~0.35 * 0.5s = 0.175s remaining)
const LIFE_DECAY = 2.0;  // life units lost per second → total life ~0.5s

export const ComicPopupSystem: React.FC = () => {
    const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const [popups, setPopups] = useState<Popup[]>([]);
    const nextId = useRef(0);
    const lastPopupTime = useRef(0);
    const lastPopupHeight = useRef(0);
    const sideToggle = useRef(1); // alternates -1 (left) / +1 (right)

    // Listen for events
    useEffect(() => {
        // World-anchored comic labels project over the runner on touch screens; keep mobile feedback in the HUD.
        if (isCoarsePointer) return undefined;
        const spawn = (text: string, color: string, scale: number = 1.0) => {
            const now = Date.now();
            const playerPos = useStore.getState().localPlayerState.position;

            // Stacking queue: if popups are too close in time, offset vertically
            if (now - lastPopupTime.current < 250) {
                lastPopupHeight.current += 1.5;
                if (lastPopupHeight.current > 4.5) lastPopupHeight.current = 1.0;
            } else {
                lastPopupHeight.current = 0;
            }
            lastPopupTime.current = now;

            // Alternate left/right, with jitter
            const side = sideToggle.current;
            sideToggle.current *= -1;

            const jitterX = (Math.random() - 0.5) * 2.0; // ±1 unit
            const jitterY = Math.random() * 1.5;          // 0–1.5 units

            const startPos = new Vector3(
                playerPos[0] + side * (6.0 + jitterX),
                playerPos[1] + 5.0 + jitterY + lastPopupHeight.current,
                playerPos[2] - 2.0
            );

            // Arc outward horizontally + upward
            const vel = new Vector3(
                side * (1.5 + Math.random() * 1.0),
                2.5 + Math.random() * 2.0,
                0
            );

            const scaleJitter = scale * (0.8 + Math.random() * 0.4); // ±20%

            setPopups(prev => {
                const next = [...prev];
                if (next.length >= 4) next.shift();

                return [...next, {
                    id: nextId.current++,
                    text,
                    position: startPos,
                    color,
                    scale: scaleJitter,
                    velocity: vel,
                    rotation: (Math.random() - 0.5) * 0.4
                }];
            });
        };

        const unsubs = [
            eventBus.on('game:start', () => spawn("РУШ!", "#FFFFFF", 1.2)),
            eventBus.on('player:dash', () => spawn("РИВОК!", "#00FFFF", 1.5)),
            eventBus.on('player:graze', () => spawn("ЛЕДЬ НЕ!", "#FFFFFF", 1.5)),
            eventBus.on('player:collect', (data: { type?: string } | undefined) => {
                if (data?.type === 'magnet') spawn("ЙОУ МАГНІТ!", "#FFD700", 1.5);
                else if (data?.type === 'shield') spawn("ЩИТ!", "#FF00FF", 1.5);
                else if (Math.random() > 0.6) spawn("ДЗЕНЬ!", "#FFD700", 0.8);
            }),
            eventBus.on('player:membrane_pop', () => spawn("ХЛЯП!", "#00BFFF", 2.5)),
            eventBus.on('player:death', () => spawn("ШЛЬОП!", "#FF6B6B", 3.0)),
            eventBus.on('player:wasted', () => spawn("ШЛЬОП!", "#FF6B6B", 3.0)),
            // === COMBAT SYSTEM v2.4.0 ===
            eventBus.on('combat:attack_up', () => spawn("БАЦ!", "#FF4500", 2.5)),
            eventBus.on('combat:attack_down', () => spawn("ШЛЬОП!", "#32CD32", 2.5)),
            eventBus.on('combat:damage', () => spawn("ХРУСЬ!", "#FF5B72", 2.0)),
            eventBus.on('combat:boss_hit', () => spawn("ГЕП!", "#FFD700", 3.0)),
            eventBus.on('bio:world-event', ({ type }) => {
                switch (type) {
                    case 'immune_checkpoint': spawn("ІМУННА ПЕРЕВІРКА!", "#A9D5FF", 1.25); break;
                    case 'cell_traffic': spawn("КЛІТИННИЙ ЗАТОР!", "#FFD47A", 1.25); break;
                    case 'platelet_repair': spawn("ТРОМБОЦИТИ РЕМОНТУЮТЬ!", "#A5EBCE", 1.2); break;
                    case 'mucus_surge': spawn("СЛИЗОВИЙ ВИКИД!", "#FFB0BD", 1.3); break;
                    case 'false_alarm': spawn("ХИБНА ТРИВОГА!", "#D7C3FF", 1.2); break;
                }
            }),
        ];

        return () => unsubs.forEach(unsub => unsub());
    }, [isCoarsePointer]);

    const removePopup = useCallback((id: number) => setPopups(list => list.filter(popup => popup.id !== id)), []);
    if (isCoarsePointer) return null;
    return <group>{popups.map(popup => <FloatingPopup key={popup.id} popup={popup} remove={removePopup} />)}</group>;
};

function FloatingPopup({ popup, remove }: { popup: Popup; remove: (id: number) => void }) {
    const anchor = useRef<Group>(null);
    const label = useRef<HTMLSpanElement>(null);
    const life = useRef(1);
    const reduced = useReducedMotion();

    useFrame((_, raw) => {
        if (!anchor.current || life.current <= 0 || document.hidden) return;
        const {status} = useStore.getState();
        if (status === GameStatus.PAUSED) return;
        if (status === GameStatus.FINISHING || status === GameStatus.VICTORY || status === GameStatus.COUNTDOWN) {
            life.current = 0;
            remove(popup.id);
            return;
        }
        const dt = visualDelta(raw);
        life.current = Math.max(0, life.current - dt * LIFE_DECAY);
        if (!reduced) {
            anchor.current.position.addScaledVector(popup.velocity, dt);
            popup.velocity.y -= dt * 10;
        }
        if (label.current) label.current.style.opacity = String(Math.min(1, life.current / FADE_START));
        if (life.current === 0) remove(popup.id);
    });

    return <group ref={anchor} position={popup.position}>
        <Html center pointerEvents="none" zIndexRange={[30, 0]}>
            <span ref={label} data-testid="comic-world-popup" className="comic-world-popup" aria-hidden="true" style={{
                display: 'block', pointerEvents: 'none', whiteSpace: 'nowrap',
                fontSize: `${Math.round(popup.scale * 19)}px`,
                color: '#FFF9EA',
                fontFamily: 'Fredoka One, system-ui, sans-serif',
                fontWeight: 900,
                letterSpacing: '0.055em',
                lineHeight: 1.05,
                padding: '4px 10px 5px',
                background: 'rgba(24, 14, 31, 0.94)',
                border: `2px solid ${popup.color}`,
                borderRadius: '7px 9px 6px 8px',
                boxShadow: `3px 3px 0 rgba(0,0,0,.78), 0 0 12px ${popup.color}55`,
                WebkitTextStroke: '0.65px #160D1B',
                paintOrder: 'stroke fill',
                textShadow: '1.5px 1.5px 0 #160D1B',
                transform: `rotate(${popup.rotation}rad) scale(${0.92 + (1 - life.current) * 0.12})`,
                transformOrigin: 'center bottom',
            }}>{popup.text}</span>
        </Html>
    </group>;
}
