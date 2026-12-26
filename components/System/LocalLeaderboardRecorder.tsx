/**
 * Records completed local runs once per session. No network access and no impact on gameplay state.
 */
import { useEffect, useRef } from 'react';
import { GameStatus } from '../../types';
import { useStore } from '../../store';
import { LocalLeaderboard } from '../../src/leaderboard/LocalLeaderboard';

export function LocalLeaderboardRecorder(): null {
  const status = useStore(state => state.status);
  const sessionStartTime = useStore(state => state.sessionStartTime);
  const recordedSession = useRef<number>(0);

  useEffect(() => {
    if (status !== GameStatus.GAME_OVER && status !== GameStatus.VICTORY) return;
    if (sessionStartTime <= 0 || recordedSession.current === sessionStartTime) return;
    const state = useStore.getState();
    if (state.sessionStartTime !== sessionStartTime) return;
    recordedSession.current = sessionStartTime;
    const leaderboard = new LocalLeaderboard();
    leaderboard.addEntry({
      playerName: 'Гравець',
      score: Math.max(0, Math.floor(state.score)),
      distance: Math.max(0, Math.floor(state.distance)),
      achievedAt: new Date().toISOString(),
      characterType: String(state.characterType ?? 'default'),
    });
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('tolove:leaderboard-updated'));
  }, [status, sessionStartTime]);

  return null;
}
