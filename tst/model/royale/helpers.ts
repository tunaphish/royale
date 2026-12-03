import { ROYALE } from '../../../src/data/royale';
import type { RunContext, RunGameState, RoyaleData } from '../../../src/model/royale/types';

/** A stand-in for GameState: just what a run reads and writes. */
export class FakeState implements RunGameState {
  gold = 0;
  dispositions: Record<string, number> = {};
  history: { student: string; event: string }[] = [];
  intel: string[] = [];

  addGold(amount: number): void {
    this.gold = Math.max(0, this.gold + amount);
  }

  disposition(student: string): number {
    return this.dispositions[student] ?? 0;
  }

  addDisposition(student: string, amount: number): void {
    this.dispositions[student] = this.disposition(student) + amount;
  }

  addHistory(student: string, event: string): void {
    this.history.push({ student, event });
  }

  knowsIntel(intel: string): boolean {
    return this.intel.includes(intel);
  }
}

/** A run's context with its own copy of the data, so a test can change the tuning without touching other tests. */
export const context = (data: RoyaleData = ROYALE): RunContext & { state: FakeState } => ({ data: structuredClone(data), state: new FakeState() });

/** Off-screen students stay put and never hide, so a test can place them and know where they'll be. */
export const keepStill = (ctx: RunContext): void => {
  ctx.data.tuning.sim.wander = 0;
  ctx.data.tuning.sim.hide = 0;
};
