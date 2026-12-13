import { nextWeekStart, SLOTS_PER_WEEK } from '../calendar';
import type { RunHistory, RunState, Tuning } from './types';

/** What a finished run comes to, and what it does to the game once the player moves on. */

export type RoyaleResult = {
  week: number;
  /** 1 is the winner. */
  placement: number;
  /** Everyone in the royale, the player included. */
  size: number;
  /** The whole ELO change, and what it's made of. */
  elo: number;
  eloParts: { placement: number; bets: number; fled: number };
  /** Gold now against gold at the start (it was earned and spent along the way). */
  gold: number;
  /** `you`, or the student who won. */
  winner: string;
  injured: boolean;
  history: RunHistory[];
  loot: RunState['loot'];
};

/** Everyone's place: the k-th to fall (from 0) places `size - k`; whoever's still standing, 1st. */
export const placements = (run: RunState): Record<string, number> => {
  const everyone = ['you', ...Object.keys(run.students)];
  const size = everyone.length;
  const result: Record<string, number> = {};
  run.fallen.forEach((id, k) => (result[id] = size - k));
  for (const id of everyone) result[id] ??= 1;
  return result;
};

export const resultOf = (run: RunState, tuning: Tuning, goldNow: number): RoyaleResult => {
  const places = placements(run);
  const placement = places.you;
  const size = 1 + Object.keys(run.students).length;
  const placementElo = tuning.placementElo[placement - 1] ?? tuning.placementElo[tuning.placementElo.length - 1] ?? 0;
  const bets = run.bets.reduce((sum, student) => sum + (placement < places[student] ? tuning.bet : -tuning.bet), 0);
  const fled = run.fled * tuning.flee.elo;
  return {
    week: run.week,
    placement,
    size,
    elo: placementElo + bets + fled,
    eloParts: { placement: placementElo, bets, fled },
    gold: goldNow - run.goldStart,
    winner: Object.keys(places).find((id) => places[id] === 1) ?? 'you',
    injured: run.injured,
    history: run.history,
    loot: run.loot,
  };
};

export interface RoyaleResultState {
  readonly calendar: { readonly time: number };
  addElo(amount: number): void;
  loseSlots(times: number[], why?: string): void;
  clearIntel(): void;
}

/**
 * Writes a royale's results into the game: ELO, and an injury's lost slots at
 * the start of the next week. Gold, history and disposition were written as
 * they happened. Forgets the intel, which was about this royale.
 */
export const applyRoyaleResult = (state: RoyaleResultState, result: RoyaleResult, tuning: Tuning): void => {
  state.addElo(result.elo);
  if (result.injured) {
    const start = nextWeekStart(state.calendar.time);
    const count = Math.min(tuning.injury.slots, SLOTS_PER_WEEK - 1);
    state.loseSlots(Array.from({ length: count }, (_, i) => start + i), 'injury');
  }
  state.clearIntel();
};

/** "1st", "2nd", "3rd", "4th"… */
export const ordinal = (n: number): string => {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${suffix}`;
};
