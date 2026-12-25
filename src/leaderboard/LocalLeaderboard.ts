/**
 * @license SPDX-License-Identifier: Apache-2.0
 * Local, offline-first leaderboard persisted in localStorage.
 */
import type { ILeaderboard, LeaderboardEntry } from './interfaces';
const STORAGE_KEY = 'tlr_leaderboard_v1';
const DEFAULT_MAX = 100;
export class LocalLeaderboard implements ILeaderboard {
  private _entries: LeaderboardEntry[] = [];
  private readonly _maxEntries: number;
  constructor(maxEntries = DEFAULT_MAX) {
    this._maxEntries = Math.max(1, Math.floor(maxEntries));
    this._load();
  }
  addEntry(entry: LeaderboardEntry): void {
    if (!Number.isFinite(entry.score) || !Number.isFinite(entry.distance) || !entry.playerName.trim()) return;
    this._entries.push(entry);
    this._entries.sort((a, b) => b.score - a.score || b.distance - a.distance);
    this._entries.length = Math.min(this._entries.length, this._maxEntries);
    this._persist();
  }
  getTopN(n: number): readonly LeaderboardEntry[] {
    return this._entries.slice(0, Math.max(0, Math.floor(n)));
  }
  clear(): void { this._entries = []; this._persist(); }
  get count(): number { return this._entries.length; }
  private _persist(): void {
    try { globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(this._entries)); } catch { /* Storage may be unavailable or full. */ }
  }
  private _load(): void {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return;
      this._entries = parsed.filter((item): item is LeaderboardEntry => item !== null && typeof item === 'object' && typeof item.playerName === 'string' && Number.isFinite(item.score) && Number.isFinite(item.distance) && typeof item.achievedAt === 'string' && typeof item.characterType === 'string').sort((a, b) => b.score - a.score).slice(0, this._maxEntries);
    } catch { this._entries = []; }
  }
}
