import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../../store';
import { GameMode, GameStatus } from '../../../types';
import { activeHitProtection } from '../../../core/physics/runnerProtection';
import { reachesDistanceFinish } from '../../../core/gameplay/runMode';
import { computeUpgradedBoostFactor } from '../../../store/gameplay/speedActions';

describe('critical task regressions', () => {
    beforeEach(() => {
        useStore.setState({
            status: GameStatus.MENU,
            maxLives: 3,
            lives: 0,
            gems: 3,
            runRevives: 0,
            maxRevives: 1,
            combo: 12,
            comboTimer: 4,
            multiplier: 4,
            shieldActive: true,
            shieldTimer: 8,
            magnetActive: true,
            magnetTimer: 8,
            speedBoostActive: true,
            speedBoostTimer: 5,
            nitroCooldownTimer: 0,
            isSpeedBoostActive: true,
            isImmortalityActive: true,
            isInvincible: true,
            invincibilityTimer: 2,
            deathTimer: 1,
            isDashing: false,
            dashCooldown: 0,
            perfectZoneTimer: 4,
            perfectZoneBonus: 100,
            comboEventTimer: 5,
            comboEventMultiplier: 2,
        });
    });

    it('clears transient HUD and power-up state before countdown', () => {
        useStore.getState().startGame();
        const state = useStore.getState();
        expect(state.status).toBe(GameStatus.COUNTDOWN);
        expect(state.combo).toBe(0);
        expect(state.comboTimer).toBe(0);
        expect(state.multiplier).toBe(1);
        expect(state.shieldActive).toBe(false);
        expect(state.magnetActive).toBe(false);
        expect(state.speedBoostActive).toBe(false);
        expect(state.nitroCooldownTimer).toBe(0);
        expect(state.isImmortalityActive).toBe(false);
        expect(state.deathTimer).toBe(0);
        expect(state.runRevives).toBe(0);
        expect(state.perfectZoneTimer).toBe(0);
        expect(state.perfectZoneBonus).toBe(0);
        expect(state.comboEventTimer).toBe(0);
        expect(state.comboEventMultiplier).toBe(1);
    });

    it('allows exactly one crystal revive per run and prevents a second spend', () => {
        useStore.setState({ status: GameStatus.GAME_OVER, gems: 2, runRevives: 0, maxRevives: 1 });
        expect(useStore.getState().revive()).toBe(true);
        expect(useStore.getState().gems).toBe(1);
        expect(useStore.getState().runRevives).toBe(1);

        useStore.setState({ status: GameStatus.GAME_OVER });
        expect(useStore.getState().revive()).toBe(false);
        expect(useStore.getState().gems).toBe(1);
        expect(useStore.getState().runRevives).toBe(1);
    });

    it('keeps overlapping shield and speed-boost protection active until both expire', () => {
        const state = useStore.getState();
        useStore.setState({
            ...state,
            status: GameStatus.PLAYING,
            shieldActive: false,
            shieldTimer: 0,
            speedBoostActive: false,
            speedBoostTimer: 0,
            isImmortalityActive: false,
        });

        useStore.getState().activateShield();
        useStore.getState().activateSpeedBoost();
        expect(useStore.getState().isImmortalityActive).toBe(true);

        useStore.getState().updateShieldTimer(60);
        expect(useStore.getState().shieldActive).toBe(false);
        expect(useStore.getState().isImmortalityActive).toBe(true);

        useStore.getState().updateSpeedBoostTimer(60);
        expect(useStore.getState().speedBoostActive).toBe(false);
        expect(useStore.getState().isImmortalityActive).toBe(false);

        useStore.getState().activateShield();
        useStore.getState().activateSpeedBoost();
        useStore.getState().updateSpeedBoostTimer(60);
        expect(useStore.getState().speedBoostActive).toBe(false);
        expect(useStore.getState().isImmortalityActive).toBe(true);

        useStore.getState().updateShieldTimer(60);
        expect(useStore.getState().shieldActive).toBe(false);
        expect(useStore.getState().isImmortalityActive).toBe(false);
    });

    it('uses a 5.5-second dash with a 30-second recharge and short protection window', () => {
        useStore.setState({
            status: GameStatus.PLAYING,
            dashCooldown: 0,
            isDashing: false,
            isInvincible: false,
            invincibilityTimer: 0,
            gameClock: 10,
        });

        useStore.getState().dash();
        expect(useStore.getState().dashCooldown).toBe(30);
        expect(useStore.getState().isDashing).toBe(true);

        useStore.getState().updateDashCooldown(5.5);
        expect(useStore.getState().dashCooldown).toBeCloseTo(24.5);
        expect(useStore.getState().isDashing).toBe(false);

        useStore.getState().updateInvincibilityTimer(1.2);
        expect(useStore.getState().isInvincible).toBe(false);
    });

    it('tracks distance progress without awarding genes for passive driving', () => {
        useStore.setState({ runGenes: 0, distance: 0, timePlayed: 0 });
        useStore.getState().increaseDistance(1000, 60);
        expect(useStore.getState().distance).toBe(1000);
        expect(useStore.getState().runGenes).toBe(0);
    });

    it('enforces a 30-second Nitro pickup cooldown and decrements it on game time', () => {
        useStore.setState({ nitroCooldownTimer: 0, speedBoostActive: false, speedBoostTimer: 0 });
        useStore.getState().activateSpeedBoost();
        expect(useStore.getState().nitroCooldownTimer).toBe(0);
        expect(useStore.getState().activateNitroPickup()).toBe(true);
        expect(useStore.getState().nitroCooldownTimer).toBe(30);
        useStore.getState().updateGameTimer(5);
        expect(useStore.getState().nitroCooldownTimer).toBe(25);
        const timerBeforeBlockedPickup = useStore.getState().speedBoostTimer;
        expect(useStore.getState().activateNitroPickup()).toBe(false);
        expect(useStore.getState().speedBoostTimer).toBe(timerBeforeBlockedPickup);
        useStore.getState().updateGameTimer(25);
        expect(useStore.getState().nitroCooldownTimer).toBe(0);
        expect(useStore.getState().activateNitroPickup()).toBe(true);
        expect(useStore.getState().nitroCooldownTimer).toBe(30);
    });

    it('uses the configured base boost factor for invalid Nitro upgrade levels', () => {
        const baseFactor = computeUpgradedBoostFactor(0);
        expect(computeUpgradedBoostFactor(3)).toBeCloseTo(baseFactor + 0.3);
        expect(computeUpgradedBoostFactor(undefined)).toBeCloseTo(baseFactor);
        expect(computeUpgradedBoostFactor(Number.NaN)).toBeCloseTo(baseFactor);
        expect(computeUpgradedBoostFactor(Number.POSITIVE_INFINITY)).toBeCloseTo(baseFactor);
    });

    it('preserves upgraded Nitro power when collecting a coin', () => {
        useStore.setState({
            baseSpeed: 10,
            speed: 10,
            speedBoostActive: false,
            isSpeedBoostActive: false,
            speedBoostTimer: 0,
            endlessUpgrades: { ...useStore.getState().endlessUpgrades, nitroPower: 3 },
            slowEffects: [],
            gameClock: 10,
            lastCollectTime: 0,
            combo: 0,
            score: 0,
        });

        useStore.getState().activateSpeedBoost();
        const beforePickup = useStore.getState();
        const boostedBeforePickup = beforePickup.speed;
        const baseSpeedBeforePickup = beforePickup.baseSpeed;
        expect(boostedBeforePickup).toBeGreaterThan(baseSpeedBeforePickup);

        useStore.getState().collectCoin(5);
        const afterPickup = useStore.getState();
        const expectedBoostedSpeed = boostedBeforePickup * (afterPickup.baseSpeed / baseSpeedBeforePickup);
        expect(afterPickup.speed).toBeCloseTo(expectedBoostedSpeed);
        expect(afterPickup.speed).toBeGreaterThan(boostedBeforePickup);
    });

    it('does not treat Nitro as blanket invulnerability', () => {
        expect(activeHitProtection('spike', {
            isImmortalityActive: true,
            isInvincible: true,
            invincibilityTimer: 0,
            isDashing: true,
        })).toBe(false);
    });

    it('finishes at 3000m only in Classic mode', () => {
        expect(reachesDistanceFinish(GameMode.CLASSIC_3KM, 3000, 3000)).toBe(true);
        expect(reachesDistanceFinish(GameMode.ENDLESS, 3000, 3000)).toBe(false);
        expect(reachesDistanceFinish(GameMode.ENDLESS, 50000, 3000)).toBe(false);
    });
});
