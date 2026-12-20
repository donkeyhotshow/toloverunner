import { Color, SRGBColorSpace } from 'three';
import { describe, expect, it } from 'vitest';
import { JUMP_SPIKE_COLOR, VIRUS_STYLES } from '../../../components/World/organicCourse';

const hue = (hex: string) => new Color(hex).getHSL({ h: 0, s: 0, l: 0 }, SRGBColorSpace).h * 360;
const hueGap = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

// Coin faces use gold/amber (#FFBC34, #FFE977, #FFCB4A) — hues of roughly 40–52°.
const COIN_GOLD = ['#FFBC34', '#FFE977', '#FFCB4A'];

describe('hazard palette readability', () => {
    it('keeps the jump hazard spikes far from coin gold so danger is not mistaken for a pickup', () => {
        for (const coin of COIN_GOLD) expect(hueGap(hue(JUMP_SPIKE_COLOR), hue(coin))).toBeGreaterThan(35);
    });

    it('gives the four hazard archetypes distinct body hues', () => {
        const hues = Object.values(VIRUS_STYLES).map(style => hue(style.color));
        for (let i = 0; i < hues.length; i++) {
            for (let j = i + 1; j < hues.length; j++) {
                // jump (orange) and weak (amber) are intentionally the only warm pair; they differ by size and glyph.
                if (i === 0 && j === 3) continue;
                expect(hueGap(hues[i]!, hues[j]!), `${i} vs ${j}`).toBeGreaterThan(25);
            }
        }
    });
});
