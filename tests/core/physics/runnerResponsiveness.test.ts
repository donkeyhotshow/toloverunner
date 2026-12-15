import { describe, expect, it } from 'vitest';
import { PlayerPhysics } from '../../../core/physics/PlayerPhysicsLogic';
import { resolveRunnerSwipe } from '../../../components/Input/runnerSwipe';

describe('runner responsiveness', () => {
    it('accepts a short deliberate swipe and waits through ambiguous diagonals', () => {
        expect(resolveRunnerSwipe(26, 3, 390)).toBe('right');
        expect(resolveRunnerSwipe(-5, -29, 390)).toBe('up');
        expect(resolveRunnerSwipe(5, -5, 390, true)).toBeNull();
        expect(resolveRunnerSwipe(35, -34, 390)).toBeNull();
        expect(resolveRunnerSwipe(35, -34, 390, true)).toBe('right');
        expect(resolveRunnerSwipe(27, 0, 1100)).toBeNull();
    });

    it('moves 30 and 120 Hz players to the same lane, without overshooting on reversal', () => {
        const at = (hz: number) => {
            const model = new PlayerPhysics();
            model.setLane(1);
            for (let i = 0; i < hz / 10; i++) model.update(1 / hz);
            const first = model.position.x;
            model.setLane(-1);
            for (let i = 0; i < hz / 2; i++) model.update(1 / hz);
            return { first, last: model.position.x };
        };
        expect(at(30).first).toBeCloseTo(at(120).first, 6);
        expect(at(30).first).toBeGreaterThan(1.4);
        expect(at(30).last).toBeCloseTo(at(120).last, 6);
        expect(at(30).last).toBeLessThan(-1.4);
    });

    it('buffers a near-floor rising-inertia case without spending a double jump', () => {
        const p = new PlayerPhysics();
        p.position.y = .35;
        p.velocity.y = -1;
        p.isGrounded = false;
        p.isJumping = true;
        p.jumpsRemaining = 1;
        p.requestJump(true);
        p.update(1 / 60);
        expect(p.velocity.y).toBeLessThan(0);
        for (let i = 0; i < 7 && p.velocity.y < 0; i++) p.update(1 / 60);
        expect(p.velocity.y).toBeGreaterThan(0);
        expect(p.jumpsRemaining).toBe(1);
    });
});
