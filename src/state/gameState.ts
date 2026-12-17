import { makeAutoObservable, toJS } from 'mobx';
import type { WeekRun } from '../model/week/types';

/**
 * Everything that outlives a scene, as plain data (IDs and numbers only),
 * so it can go straight into a save file.
 */
export type GameStateData = {
  gold: number;
  /** Shared with ink through stat() and add_stat(). */
  stats: Record<string, number>;
  /** Shared with ink through flag() and set_flag(). */
  flags: Record<string, boolean>;
  /** A duel week in progress (`docs/features/004-duel-week.md`), saved after every step; null outside one. */
  week: WeekRun | null;
};

/** The live, observable game state for the current save slot. */
export class GameState {
  gold: number;
  stats: Record<string, number>;
  flags: Record<string, boolean>;
  week: WeekRun | null;

  constructor(data: GameStateData) {
    this.gold = data.gold;
    this.stats = data.stats;
    this.flags = data.flags;
    this.week = data.week;
    makeAutoObservable(this);
  }

  /** A plain copy for saving. */
  toData(): GameStateData {
    return toJS({
      gold: this.gold,
      stats: this.stats,
      flags: this.flags,
      week: this.week,
    });
  }

  /** Stats nobody has set yet count as 0. */
  stat(name: string): number {
    return this.stats[name] ?? 0;
  }

  flag(name: string): boolean {
    return this.flags[name] ?? false;
  }

  setFlag(name: string, value: boolean): void {
    this.flags[name] = value;
  }

  addStat(name: string, amount: number): void {
    this.stats[name] = this.stat(name) + amount;
  }

  addGold(amount: number): void {
    this.gold = Math.max(0, this.gold + amount);
  }

  /** Starts a duel week, or ends it with null. */
  setWeek(run: WeekRun | null): void {
    this.week = run;
  }
}
