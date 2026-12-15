/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Enhanc Controls - Advanced Input System with Haptic Feedback
 */

import React, { useEffect, useCallback, useRef } from 'react';
import { useStore } from '../../store';
import { GameStatus } from '../../types';
import { debugLog } from '../../utils/debug';
import { getPerformanceManager } from '../../infrastructure/performance/PerformanceManager';
import { registerGameLoopCallback, unregisterGameLoopCallback } from '../System/GameLoopRegistry';
import { useCombatSystem } from '../Gameplay/Combat/useCombatSystem';

interface InputState {
    keys: Set<string>;
    mouse: { x: number; y: number; buttons: number };
    touch: { active: boolean; id: number; startX: number; startY: number; currentX: number; currentY: number };
    gamepad: Gamepad | null;
}

interface HapticPattern {
    duration: number;
    strongMagnitude: number;
    weakMagnitude: number;
}

type InputCallback = (...args: unknown[]) => void;

export class EnhancedInputManager {
    private inputState: InputState = {
        keys: new Set(),
        mouse: { x: 0, y: 0, buttons: 0 },
        touch: { active: false, id: -1, startX: 0, startY: 0, currentX: 0, currentY: 0 },
        gamepad: null
    };

    private callbacks: Map<string, InputCallback[]> = new Map();
    private hapticSupported = false;
    private lastInputTime = 0;
    private inputBuffer: string[] = [];
    private comboSequences: Map<string, InputCallback> = new Map();
    private _listenersAttached = false;

    // Bound handlers for proper cleanup
    private boundHandlers: {
        keydown: (e: KeyboardEvent) => void;
        keyup: (e: KeyboardEvent) => void;
        mousemove: (e: MouseEvent) => void;
        mousedown: (e: MouseEvent) => void;
        mouseup: (e: MouseEvent) => void;
        touchstart: (e: TouchEvent) => void;
        touchmove: (e: TouchEvent) => void;
        touchend: (e: TouchEvent) => void;
        touchcancel: (e: TouchEvent) => void;
        gamepadconnected: (e: GamepadEvent) => void;
        gamepaddisconnected: (e: GamepadEvent) => void;
    };

    constructor() {
        // Pre-bind handlers to ensure proper cleanup
        this.boundHandlers = {
            keydown: this.handleKeyDown.bind(this),
            keyup: this.handleKeyUp.bind(this),
            mousemove: this.handleMouseMove.bind(this),
            mousedown: this.handleMouseDown.bind(this),
            mouseup: this.handleMouseUp.bind(this),
            touchstart: this.handleTouchStart.bind(this),
            touchmove: this.handleTouchMove.bind(this),
            touchend: this.handleTouchEnd.bind(this),
            touchcancel: (e) => {
                if (Array.from(e.changedTouches).some(t => t.identifier === this.inputState.touch.id)) this.inputState.touch.active = false;
            },
            gamepadconnected: this.handleGamepadConnected.bind(this),
            gamepaddisconnected: this.handleGamepadDisconnected.bind(this)
        };

        this.setupEventListeners();
        this.checkHapticSupport();
        this.setupComboSequences();
    }

    private setupEventListeners() {
        if (this._listenersAttached) return;
        window.addEventListener('keydown', this.boundHandlers.keydown);
        window.addEventListener('keyup', this.boundHandlers.keyup);
        window.addEventListener('mousemove', this.boundHandlers.mousemove);
        window.addEventListener('mousedown', this.boundHandlers.mousedown);
        window.addEventListener('mouseup', this.boundHandlers.mouseup);
        window.addEventListener('touchstart', this.boundHandlers.touchstart, { passive: false });
        window.addEventListener('touchmove', this.boundHandlers.touchmove, { passive: false });
        window.addEventListener('touchend', this.boundHandlers.touchend, { passive: false });
        window.addEventListener('touchcancel', this.boundHandlers.touchcancel);
        window.addEventListener('gamepadconnected', this.boundHandlers.gamepadconnected);
        window.addEventListener('gamepaddisconnected', this.boundHandlers.gamepaddisconnected);
        this._listenersAttached = true;
    }

    /** Регистрация слушателей (вызывать после destroy() при повторном монтировании). */
    public init() {
        this.setupEventListeners();
        if (this.comboSequences.size === 0) this.setupComboSequences();
    }

    private checkHapticSupport() {
        this.hapticSupported = 'vibrate' in navigator;
        debugLog('🎮 Haptic feedback support:', this.hapticSupported);
    }

    private setupComboSequences() {
        // Комбо для специальных действий
        this.comboSequences.set('ArrowUp,ArrowUp,ArrowDown,ArrowDown', () => {
            this.triggerEvent('konami-code');
            this.playHaptic({ duration: 500, strongMagnitude: 1.0, weakMagnitude: 0.5 });
        });

        this.comboSequences.set('KeyA,KeyS,KeyD,KeyF', () => {
            this.triggerEvent('speed-combo');
            this.playHaptic({ duration: 200, strongMagnitude: 0.8, weakMagnitude: 0.3 });
        });
    }

    public resetInput() {
        this.inputState.keys.clear();
        this.inputState.touch.active = false;
        this.inputBuffer.length = 0;
    }

    // Обработчики клавиатуры
    private handleKeyDown(event: KeyboardEvent) {
        // Игнорируем автоповтор для игровых управляющих клавиш
        const gameKeys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'];

        if (event.repeat && gameKeys.includes(event.code)) {
            return;
        }

        if (useStore.getState().status !== GameStatus.PLAYING) return;
        this.inputState.keys.add(event.code);
        this.addToInputBuffer(event.code);
        this.triggerEvent('keydown', { code: event.code, key: event.key });

        // Предотвращаем стандартное поведение для игровых клавиш
        if (gameKeys.includes(event.code)) {
            event.preventDefault();
            event.stopPropagation();
        }
    }

    private handleKeyUp(event: KeyboardEvent) {
        this.inputState.keys.delete(event.code);
        this.triggerEvent('keyup', { code: event.code, key: event.key });
    }

    // Обработчики мыши
    private handleMouseMove(event: MouseEvent) {
        this.inputState.mouse.x = event.clientX;
        this.inputState.mouse.y = event.clientY;
        this.triggerEvent('mousemove', { x: event.clientX, y: event.clientY });
    }

    private handleMouseDown(event: MouseEvent) {
        this.inputState.mouse.buttons = event.buttons;
        this.triggerEvent('mousedown', { button: event.button, x: event.clientX, y: event.clientY });
    }

    private handleMouseUp(event: MouseEvent) {
        this.inputState.mouse.buttons = event.buttons;
        this.triggerEvent('mouseup', { button: event.button, x: event.clientX, y: event.clientY });
    }

    // Обработчики тач-событий
    private handleTouchStart(event: TouchEvent) {
        if (useStore.getState().status !== GameStatus.PLAYING || this.inputState.touch.active ||
            (event.target instanceof Element && event.target.closest('button, a, input, select, textarea, [role="button"]'))) return;
        const touch = event.changedTouches[0];
        if (!touch) return;
        event.preventDefault();
        this.inputState.touch = {
            active: true,
            id: touch.identifier,
            startX: touch.clientX,
            startY: touch.clientY,
            currentX: touch.clientX,
            currentY: touch.clientY
        };
        this.triggerEvent('touchstart', { x: touch.clientX, y: touch.clientY });
    }

    private handleTouchMove(event: TouchEvent) {
        if (!this.inputState.touch.active) return;
        const touch = Array.from(event.changedTouches).find(t => t.identifier === this.inputState.touch.id);
        if (!touch) return;
        event.preventDefault();
        this.inputState.touch.currentX = touch.clientX;
        this.inputState.touch.currentY = touch.clientY;

        const deltaX = touch.clientX - this.inputState.touch.startX;
        const deltaY = touch.clientY - this.inputState.touch.startY;

        this.triggerEvent('touchmove', { x: touch.clientX, y: touch.clientY, deltaX, deltaY });
    }

    private handleTouchEnd(event: TouchEvent) {
        if (!this.inputState.touch.active) return;
        const touch = Array.from(event.changedTouches).find(t => t.identifier === this.inputState.touch.id);
        if (!touch) return;
        this.inputState.touch.active = false;
        if (useStore.getState().status !== GameStatus.PLAYING) return;
        event.preventDefault();

        const startX = this.inputState.touch.startX;
        const startY = this.inputState.touch.startY;
        const currentX = touch.clientX;
        const currentY = touch.clientY;
        const deltaX = currentX - startX;
        const deltaY = currentY - startY;

        // Определяем тип жеста
        const swipeThreshold = 50;
        const tapThreshold = 10;

        if (Math.abs(deltaX) < tapThreshold && Math.abs(deltaY) < tapThreshold) {
            this.triggerEvent('tap', { x: currentX, y: currentY });
        } else if (Math.abs(deltaX) > swipeThreshold || Math.abs(deltaY) > swipeThreshold) {
            const direction = this.getSwipeDirection(deltaX, deltaY);
            this.triggerEvent('swipe', { direction, deltaX, deltaY });
            this.playHaptic({ duration: 100, strongMagnitude: 0.5, weakMagnitude: 0.2 });
        }

        this.triggerEvent('touchend', { deltaX, deltaY });
    }

    private getSwipeDirection(deltaX: number, deltaY: number): string {
        if (Math.abs(deltaX) > Math.abs(deltaY)) {
            return deltaX > 0 ? 'right' : 'left';
        } else {
            return deltaY > 0 ? 'down' : 'up';
        }
    }

    // Обработчики геймпада
    private handleGamepadConnected(event: GamepadEvent) {
        this.inputState.gamepad = event.gamepad;
        this.triggerEvent('gamepad-connected', { gamepad: event.gamepad });
        debugLog('🎮 Gamepad connected:', event.gamepad.id);
    }

    private handleGamepadDisconnected(event: GamepadEvent) {
        this.inputState.gamepad = null;
        this.triggerEvent('gamepad-disconnected', { gamepad: event.gamepad });
        debugLog('🎮 Gamepad disconnected');
    }

    // Обновление состояния геймпада (нужно вызывать в игровом цикле)
    updateGamepad() {
        if (!this.inputState.gamepad) return;

        const gamepads = navigator.getGamepads();
        const gamepad = gamepads[this.inputState.gamepad.index];

        if (!gamepad) return;

        // Проверяем кнопки
        gamepad.buttons.forEach((button, index) => {
            if (button.pressed) {
                this.triggerEvent('gamepad-button', { index, value: button.value });
            }
        });

        // Проверяем стики
        gamepad.axes.forEach((axis, index) => {
            if (Math.abs(axis) > 0.1) { // Мертвая зона
                this.triggerEvent('gamepad-axis', { index, value: axis });
            }
        });
    }

    // Система комбо
    private addToInputBuffer(input: string) {
        const currentTime = Date.now();

        // Очищаем старые входы (старше 2 секунд)
        if (currentTime - this.lastInputTime > 2000) {
            this.inputBuffer = [];
        }

        this.inputBuffer.push(input);
        this.lastInputTime = currentTime;

        // Ограничиваем размер буфера
        if (this.inputBuffer.length > 10) {
            // We drop the oldest input; record as missed input for telemetry
            this.inputBuffer.shift();
            try {
                getPerformanceManager().incrementMissedInputs(1);
            } catch {
                // ignore in non-browser env
            }
        }

        // Проверяем комбо
        this.checkComboSequences();
    }

    private checkComboSequences() {
        const inputString = this.inputBuffer.join(',');

        for (const [sequence, callback] of this.comboSequences) {
            if (inputString.includes(sequence)) {
                callback();
                this.inputBuffer = []; // Очищаем буфер после успешного комбо
                break;
            }
        }
    }

    // Тактильная обратная связь
    playHaptic(pattern: HapticPattern) {
        if (!this.hapticSupported) return;

        // Простая вибрация для мобильных устройств
        if ('vibrate' in navigator) {
            navigator.vibrate(pattern.duration);
        }

        // Геймпад вибрация (если поддерживается)
        if (this.inputState.gamepad && 'vibrationActuator' in this.inputState.gamepad) {
            const actuator = (this.inputState.gamepad as Gamepad & { vibrationActuator?: { playEffect: (name: string, opts: { duration: number; strongMagnitude: number; weakMagnitude: number }) => Promise<unknown> } }).vibrationActuator;
            if (actuator && actuator.playEffect) {
                actuator.playEffect('dual-rumble', {
                    duration: pattern.duration,
                    strongMagnitude: pattern.strongMagnitude,
                    weakMagnitude: pattern.weakMagnitude
                });
            }
        }
    }

    // Система событий
    on(event: string, callback: InputCallback) {
        if (!this.callbacks.has(event)) {
            this.callbacks.set(event, []);
        }
        this.callbacks.get(event)!.push(callback);
    }

    off(event: string, callback: InputCallback) {
        const callbacks = this.callbacks.get(event);
        if (callbacks) {
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    private triggerEvent(event: string, data?: unknown) {
        const callbacks = this.callbacks.get(event);
        if (callbacks) {
            callbacks.forEach(callback => callback(data));
        }
    }

    // Проверка состояния клавиш
    isKeyPressed(key: string): boolean {
        return this.inputState.keys.has(key);
    }

    // Получение состояния мыши
    getMouseState() {
        return { ...this.inputState.mouse };
    }

    // Получение состояния тача
    getTouchState() {
        return { ...this.inputState.touch };
    }

    /** Снять все слушатели и очистить состояние (вызывать при размонтировании компонента). */
    destroy() {
        if (!this._listenersAttached) return;
        window.removeEventListener('keydown', this.boundHandlers.keydown);
        window.removeEventListener('keyup', this.boundHandlers.keyup);
        window.removeEventListener('mousemove', this.boundHandlers.mousemove);
        window.removeEventListener('mousedown', this.boundHandlers.mousedown);
        window.removeEventListener('mouseup', this.boundHandlers.mouseup);
        window.removeEventListener('touchstart', this.boundHandlers.touchstart);
        window.removeEventListener('touchmove', this.boundHandlers.touchmove);
        window.removeEventListener('touchend', this.boundHandlers.touchend);
        window.removeEventListener('touchcancel', this.boundHandlers.touchcancel);
        window.removeEventListener('gamepadconnected', this.boundHandlers.gamepadconnected);
        window.removeEventListener('gamepaddisconnected', this.boundHandlers.gamepaddisconnected);
        this._listenersAttached = false;
        this.callbacks.clear();
        this.comboSequences.clear();
        this.inputBuffer = [];
    }
}

// Глобальный экземпляр менеджера ввода
const inputManager = new EnhancedInputManager();

// React компонент для інтеграції з грою
export const EnhancedControls: React.FC = () => {
    const setLocalPlayerState = useStore(s => s.setLocalPlayerState);
    const dash = useStore(s => s.dash);
    const { triggerAttack } = useCombatSystem();
    const jumpRelease = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const cancelJumpRelease = useCallback(() => clearTimeout(jumpRelease.current), []);
    const pulseJump = useCallback((duration: number) => {
        cancelJumpRelease();
        useStore.getState().jump();
        jumpRelease.current = setTimeout(() => {
            if (useStore.getState().status === GameStatus.PLAYING) useStore.getState().stopJump();
        }, duration);
    }, [cancelJumpRelease]);

    // Define all callbacks at the top level
    const handleMovement = useCallback((data: { code: string }) => {
        // Use store getter to get fresh state and avoid stale closures
        const store = useStore.getState();
        const { localPlayerState, laneCount } = store;
        let newLane = localPlayerState.lane;

        if (data.code === 'ArrowLeft' || data.code === 'KeyA') {
            newLane = Math.max(-Math.floor(laneCount / 2), localPlayerState.lane - 1);
        } else if (data.code === 'ArrowRight' || data.code === 'KeyD') {
            newLane = Math.min(Math.floor(laneCount / 2), localPlayerState.lane + 1);
        }

        if (newLane !== localPlayerState.lane) {
            setLocalPlayerState({ lane: newLane });
            inputManager.playHaptic({ duration: 50, strongMagnitude: 0.3, weakMagnitude: 0.1 });
        }

        // Стрибок + Атака UP
        // B-02: Only use the eventBus path (store.jump) for keyboard — do NOT also set
        // isJumping:true in the store, which would cause requestJump() to fire again on
        // the next physics tick (double-consuming jumpsRemaining).
        if (data.code === 'Space' || data.code === 'ArrowUp' || data.code === 'KeyW') {
            cancelJumpRelease();
            store.jump();
            triggerAttack('up'); // ⚔️ Trigger UP Attack
            inputManager.playHaptic({ duration: 100, strongMagnitude: 0.5, weakMagnitude: 0.2 });
            if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('player-jump'));
        }

        // Скольження + Атака DOWN
        if (data.code === 'ArrowDown' || data.code === 'KeyS') {
            setLocalPlayerState({ isSliding: true });
            triggerAttack('down'); // ⚔️ Trigger DOWN Attack
            inputManager.playHaptic({ duration: 50, strongMagnitude: 0.2, weakMagnitude: 0.1 });
        }

        // Ривок
        if (data.code === 'ShiftLeft' || data.code === 'ShiftRight') {
            dash();
        }
    }, [setLocalPlayerState, triggerAttack, dash, cancelJumpRelease]);

    const handleKeyUp = useCallback((data: { code: string }) => {
        // Allow key up to reset state even during countdown
        const store = useStore.getState();
        if (data.code === 'Space' || data.code === 'ArrowUp' || data.code === 'KeyW') {
            store.stopJump();
        }
        if (data.code === 'ArrowDown' || data.code === 'KeyS') {
            store.setLocalPlayerState({ isSliding: false });
        }
    }, []);

    // Обробники свайпів для мобільних пристроїв
    const handleSwipe = useCallback((data: { direction: string }) => {
        const store = useStore.getState();
        switch (data.direction) {
            case 'left':
                handleMovement({ code: 'ArrowLeft' });
                break;
            case 'right':
                handleMovement({ code: 'ArrowRight' });
                break;
            case 'up':
                pulseJump(200);
                triggerAttack('up');
                break;
            case 'down':
                if (!store.localPlayerState.isJumping) store.setLocalPlayerState({ isSliding: true });
                triggerAttack('down');
                break;
        }
    }, [handleMovement, pulseJump, triggerAttack]);

    const handleTap = useCallback(() => pulseJump(150), [pulseJump]);

    const handleGamepadButton = useCallback((data: { index: number }) => {
        const store = useStore.getState();
        // A button (index 0) or B button (index 1) for jump/dash
        // B-02: single eventBus path, no duplicate store.isJumping write
        if (data.index === 0) store.jump();
        if (data.index === 1) store.dash();
    }, []);

    const handleSpeedCombo = useCallback(() => dash(), [dash]);

    // Initialize input manager
    useEffect(() => {
        inputManager.init();
        return () => inputManager.destroy();
    }, []);

    // B-04: When the window loses focus (tab switch, Alt-Tab, mobile home button) the browser
    // never fires keyup events for held keys.  Without this cleanup, isSliding / isJumping
    // stay true in the store forever — locking the player in slide or blocking double-jump.

    useEffect(() => {
        const resetInputState = () => {
            const store = useStore.getState();
            // Flush InputManager's internal held-key set so no ghost presses survive
            inputManager.resetInput();
            cancelJumpRelease();
            store.setLocalPlayerState({ isSliding: false });
            store.stopJump();
        };

        // Named handler — required so removeEventListener can match by reference
        const handleVisibilityChange = () => {
            if (document.hidden) resetInputState();
        };

        const unsubscribe = useStore.subscribe((state, previous) => {
            if (previous.status === GameStatus.PLAYING && state.status !== GameStatus.PLAYING) resetInputState();
        });
        window.addEventListener('blur', resetInputState);
        document.addEventListener('visibilitychange', handleVisibilityChange);

        return () => {
            unsubscribe();
            cancelJumpRelease();
            window.removeEventListener('blur', resetInputState);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        };
    }, [cancelJumpRelease]);

    // Register gamepad update in game loop
    useEffect(() => {
        const callback = () => {
            if (useStore.getState().status === GameStatus.PLAYING) {
                inputManager.updateGamepad();
            }
        };

        registerGameLoopCallback('worldUpdate', callback);
        return () => unregisterGameLoopCallback('worldUpdate', callback);
    }, []);

    // Subscribe to one-shot input events
    useEffect(() => {
        const handleKeyDownInternal = (data: { code: string }) => {
            if (useStore.getState().status === GameStatus.PLAYING) handleMovement(data);
        };

        const handleSwipeInternal = (data: { direction: string }) => {
            if (useStore.getState().status === GameStatus.PLAYING) {
                handleSwipe(data);
            }
        };

        inputManager.on('keydown', handleKeyDownInternal as InputCallback);
        inputManager.on('keyup', handleKeyUp as InputCallback);
        inputManager.on('swipe', handleSwipeInternal as InputCallback);
        inputManager.on('tap', handleTap);
        inputManager.on('gamepad-button', handleGamepadButton as InputCallback);
        inputManager.on('speed-combo', handleSpeedCombo);

        return () => {
            inputManager.off('keydown', handleKeyDownInternal as InputCallback);
            inputManager.off('keyup', handleKeyUp as InputCallback);
            inputManager.off('swipe', handleSwipeInternal as InputCallback);
            inputManager.off('tap', handleTap);
            inputManager.off('gamepad-button', handleGamepadButton as InputCallback);
            inputManager.off('speed-combo', handleSpeedCombo);

            // Сбрасываем состояния при размонтировании
            setLocalPlayerState({ isSliding: false });
        };
    }, [handleMovement, handleSwipe, handleTap, handleGamepadButton, handleSpeedCombo, handleKeyUp, setLocalPlayerState]);

    // Physics publishes jump and slide state. Keyboard polling must never
    // overwrite that state: doing so cancels touch and gamepad actions every frame.
    return null;
};

// Экспорт менеджера для использования в других компонентах (singleton, не компонент)
// eslint-disable-next-line react-refresh/only-export-components -- inputManager — синглтон, не React-компонент
export { inputManager };
