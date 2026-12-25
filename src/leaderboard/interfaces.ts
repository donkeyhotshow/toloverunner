/** @license SPDX-License-Identifier: Apache-2.0 */
export interface LeaderboardEntry {
  playerName: string;
  score: number;
  distance: number;
  achievedAt: string;
  characterType: string;
}
export interface ILeaderboard {
  addEntry(entry: LeaderboardEntry): void;
  getTopN(n: number): readonly LeaderboardEntry[];
  clear(): void;
  readonly count: number;
}
export interface IRemoteLeaderboard extends ILeaderboard {
  sync(): Promise<SyncResult>;
  fetchGlobal(n: number): Promise<readonly LeaderboardEntry[]>;
}
export interface SyncResult { uploaded: number; downloaded: number; syncedAt: string; error?: string }
