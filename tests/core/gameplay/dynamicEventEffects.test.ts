import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../../store';
import { ProceduralSystem } from '../../../components/System/Procedural';

describe('Endless dynamic event effects', () => {
    beforeEach(() => {
        const state = useStore.getState();
        useStore.setState({
            score: 0,
            combo: 0,
            gameClock: 1,
            lastCollectTime: 0,
            perfectZoneTimer: 0,
            perfectZoneBonus: 0,
            comboEventTimer: 0,
            comboEventMultiplier: 1,
            endlessUpgrades: { ...state.endlessUpgrades },
        });
    });

    it('turns perfect-zone pickups into guaranteed bonus collections', () => {
        useStore.getState().activatePerfectZone(2, 1);
        useStore.getState().collectCoin(10);

        expect(useStore.getState().score).toBe(110);
        expect(useStore.getState().perfectTimingBonus).toBe(100);

        useStore.getState().updateGameTimer(2.1);
        expect(useStore.getState().perfectZoneTimer).toBe(0);
        expect(useStore.getState().perfectZoneBonus).toBe(0);
    });

    it('applies and expires the temporary combo score multiplier', () => {
        useStore.getState().activateComboMultiplier(2, 0.5);
        useStore.getState().addScore(5);
        expect(useStore.getState().score).toBe(10);
        useStore.getState().collectCoin(10);
        expect(useStore.getState().score).toBe(30);

        useStore.getState().updateGameTimer(2.1);
        expect(useStore.getState().comboEventTimer).toBe(0);
        expect(useStore.getState().comboEventMultiplier).toBe(1);

        useStore.getState().addScore(10);
        expect(useStore.getState().score).toBe(40);
    });

    it('limits obstacle-wave pressure to its configured distance window and resets it per run', () => {
        const procedural = new ProceduralSystem('dynamic-event-test');
        expect(procedural.getObstacleWaveIntensityAt(50)).toBe(0);

        procedural.triggerObstacleWave(50, 100, 0.8);
        expect(procedural.getObstacleWaveIntensityAt(49)).toBe(0);
        expect(procedural.getObstacleWaveIntensityAt(50)).toBe(0.8);
        expect(procedural.getObstacleWaveIntensityAt(150)).toBe(0.8);
        expect(procedural.getObstacleWaveIntensityAt(151)).toBe(0);

        procedural.init('next-run');
        expect(procedural.getObstacleWaveIntensityAt(50)).toBe(0);
    });
});
