import { ROYALE } from '../../../src/data/royale';
import type { RunContext, RunGameState, RoyaleData } from '../../../src/model/royale/types';

/** A stand-in for GameState: just what a run reads and writes. */
export class FakeState implements RunGameState {
  gold = 0;
  dispositions: Record<string, number> = {};
  history: { student: string; event: string }[] = [];
  knowledge: string[] = [];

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

  knows(key: string): boolean {
    return this.knowledge.includes(key);
  }
}

/** A run's context with its own copy of the data, so a test can change the tuning without touching other tests. */
export const context = (data: RoyaleData = ROYALE): RunContext & { state: FakeState } => ({ data: structuredClone(data), state: new FakeState() });
