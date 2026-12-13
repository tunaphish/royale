import { isOver, storyletOf } from './run';
import type { RoyaleData, RunState } from './types';

/**
 * The order things play out at a place (`Royale.settle`), as a pure
 * function: the scene asks for the next step, does it, and asks again until
 * it's the player's move.
 */

/**
 * Where the player has got to at their place, outside the run: whether
 * they've arrived (the stage lit, the place's line played) and whether the
 * storylet picked on arriving has played. Kept as places, so going somewhere
 * else (or fleeing a fight) starts both over without being reset.
 */
export type Progress = {
  /** The place the player last arrived at. */
  arrivedAt: string | null;
  /** The place the storylet picked on arriving was played at (or found none). */
  pickedAt: string | null;
  /** The results story has been told (it's told again after a reload: it changes nothing). */
  resultsTold: boolean;
};

export type Step =
  /** The run is over: its results are told, line by line. */
  | 'results'
  /** The run is over and told: the player moves on. */
  | 'over'
  /** Being brought in (blindfolded, not knowing where), once, before the first place. */
  | 'intro'
  /** Arrive: the stage lights up on the place, then its line. */
  | 'arrive'
  /** A storylet's `after` knot, once the fight it started is over. */
  | 'after'
  /** A bell waits to be heard. */
  | 'bell'
  /** A fight waits: the player's move (going into Battle). */
  | 'fight'
  /** A storylet waits to play: someone walking in, the final, or one the player picked. */
  | 'storylet'
  /** Pick one of the place's storylets at random and play it (the first time here). */
  | 'pick'
  /** Nothing plays on its own: the player picks what's left here, or leaves. */
  | 'wait';

/**
 * What happens next at the player's place: the intro comes before anything
 * else, and the results after everything. A storylet finishing after its
 * fight comes before the beat's bells, and bells before whoever walks in.
 */
export const nextStep = (run: RunState, progress: Progress): Step => {
  const here = run.you.place;
  const { pending } = run;
  if (isOver(run)) return progress.resultsTold ? 'over' : 'results';
  if (!run.introduced) return 'intro';
  if (progress.arrivedAt !== here) return 'arrive';
  if (pending?.kind === 'storylet' && pending.after) return 'after';
  if (run.notices.length > 0) return 'bell';
  if (pending?.kind === 'fight') return 'fight';
  if (pending?.kind === 'storylet') return 'storylet';
  if (progress.pickedAt !== here) return 'pick';
  return 'wait';
};

/**
 * Progress when the scene starts. Coming back from a fight, or reloading with
 * one waiting, the player is already there, the stage lit; otherwise they
 * arrive again. A storylet already played here means the player was choosing,
 * so nothing is picked for them again.
 */
export const startProgress = (run: RunState, { fromFight = false }: { fromFight?: boolean } = {}): Progress => {
  const here = run.you.place;
  const fighting = run.pending?.kind === 'fight';
  const playedHere = run.played.some((dealt) => storyletOf(dealt).place === here);
  return {
    arrivedAt: fighting ? here : null,
    pickedAt: (fromFight && fighting) || playedHere ? here : null,
    resultsTold: false,
  };
};

/** What Battle is handed for the waiting fight, as `BattleData` takes it. */
export type FightSetup = {
  enemy: string;
  dressAs?: string;
  fleeable?: boolean;
  place: string;
  dark: boolean;
  hp: number;
  ambush?: 'you' | 'them';
};

/**
 * The waiting fight, set up for Battle: fought where it started, as the place
 * looks now. A student with a fight of their own (`hasFight`) plays it;
 * anyone else fights as the thief, dressed as themselves. The final can't be
 * fled.
 */
export const fightSetup = (run: RunState, data: RoyaleData, { dark, hasFight }: { dark: boolean; hasFight: (student: string) => boolean }): FightSetup | null => {
  const { pending } = run;
  if (pending?.kind !== 'fight') return null;
  const { enemy } = pending;
  const final = !!pending.from && storyletOf(pending.from.dealt).storylet === 'final';
  const who = enemy.kind === 'student'
    ? { ...(hasFight(enemy.student) ? { enemy: enemy.student } : { enemy: 'thief', dressAs: enemy.student }), fleeable: !final }
    : { enemy: data.fauna[enemy.fauna].enemy };
  return { ...who, place: run.you.place, dark, hp: run.you.hp, ambush: pending.ambush };
};
