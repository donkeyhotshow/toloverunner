import { describe, expect, it } from 'vitest';
import { EGG_MOUTH_Y, EGG_MOUTH_Z, eggAfterSwallow, FINISH_DURATION, FINISH_DIVE_DURATION, finishChoreography, finishShadowOpacity } from '../../../components/World/finishChoreography';

const start = { eggZ: -89, eggY: 4.1, runnerX: -2, runnerY: 0.2 };

describe('finish shot', () => {
    it('fades the contact shadow with the runner during the swallow', () => {
        expect(finishShadowOpacity(.81, 1)).toBeCloseTo(.81);
        expect(finishShadowOpacity(.81, .3)).toBeGreaterThan(0);
        expect(finishShadowOpacity(.81, .025)).toBe(0);
        expect(finishShadowOpacity(.81, 0)).toBe(0);
    });
    it('starts from the actual lane and landmark without teleporting', () => {
        expect(finishChoreography(0, start)).toMatchObject({ ...start, runnerZ: 0, runnerScale: 1, entered: false });
    });
    it('keeps the hero fully visible until its head reaches the mouth', () => {
        const exact = {...start, eggStartScale: 1.48, headCenterY: .48, headCenterZ: .02};
        expect(finishChoreography(.81, exact).runnerScale).toBe(1);
        const frame = finishChoreography(.82, exact);
        expect(frame.entered).toBe(true);
        expect(frame.runnerY + exact.headCenterY).toBeCloseTo(frame.mouthY, 5);
        expect(frame.runnerZ + exact.headCenterZ).toBeCloseTo(frame.mouthZ, 5);
        expect(finishChoreography(.94, exact).runnerScale).toBeLessThan(.2);
    });
    it('holds on the egg for a visible reaction after the dive', () => {
        const hold = FINISH_DURATION - FINISH_DIVE_DURATION;
        expect(hold).toBeGreaterThanOrEqual(1.5);
        expect(hold).toBeLessThanOrEqual(2);
        expect(eggAfterSwallow(FINISH_DIVE_DURATION, start).wobble).toBeCloseTo(finishChoreography(1, start).eggWobble);
        const reaction = eggAfterSwallow(FINISH_DIVE_DURATION + hold * .27, start);
        expect(reaction.blinkLeft).toBeGreaterThan(.65);
        expect(reaction.blinkRight).toBeLessThan(.30);
        expect(eggAfterSwallow(FINISH_DURATION, start).grin).toBeCloseTo(0);
    });
    it('centres the runner, approaches the egg, crosses the mouth and fades inside', () => {
        const approach = finishChoreography(.55, start);
        expect(approach.eggZ).toBeGreaterThan(start.eggZ);
        expect(approach.runnerZ).toBeLessThan(0);
        const end = finishChoreography(1, start);
        expect(end.runnerX).toBe(0);
        expect(end.runnerY).toBeCloseTo(end.eggY + EGG_MOUTH_Y);
        expect(end.runnerZ).toBeLessThan(end.eggZ + EGG_MOUTH_Z);
        expect(end.entered).toBe(true);
        expect(end.runnerScale).toBe(0);
    });
});
