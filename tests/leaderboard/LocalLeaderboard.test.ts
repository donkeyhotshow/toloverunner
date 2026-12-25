/** @license SPDX-License-Identifier: Apache-2.0 */
import { describe, it, expect, beforeEach } from 'vitest';
import { LocalLeaderboard } from '../../src/leaderboard/LocalLeaderboard';
import type { LeaderboardEntry } from '../../src/leaderboard/interfaces';
const makeEntry = (score: number, name = 'Player'): LeaderboardEntry => ({ playerName: name, score, distance: score * 10, achievedAt: new Date().toISOString(), characterType: 'default' });
describe('LocalLeaderboard', () => {
  beforeEach(() => localStorage.clear());
  it('starts empty', () => expect(new LocalLeaderboard().count).toBe(0));
  it('stores entries and sorts by score descending', () => { const lb = new LocalLeaderboard(); lb.addEntry(makeEntry(50)); lb.addEntry(makeEntry(200)); lb.addEntry(makeEntry(100)); expect(lb.getTopN(3).map(x => x.score)).toEqual([200,100,50]); });
  it('limits getTopN and enforces maxEntries', () => { const lb = new LocalLeaderboard(5); for (let i=0;i<10;i++) lb.addEntry(makeEntry(i*10)); expect(lb.count).toBe(5); expect(lb.getTopN(3)).toHaveLength(3); });
  it('clears entries', () => { const lb = new LocalLeaderboard(); lb.addEntry(makeEntry(999)); lb.clear(); expect(lb.count).toBe(0); });
  it('persists and reloads entries', () => { const first = new LocalLeaderboard(); first.addEntry(makeEntry(777,'Hero')); const second = new LocalLeaderboard(); expect(second.getTopN(1)[0]?.playerName).toBe('Hero'); });
  it('ignores malformed entries', () => { const lb = new LocalLeaderboard(); lb.addEntry({...makeEntry(10), score: Number.NaN}); expect(lb.count).toBe(0); });
});
