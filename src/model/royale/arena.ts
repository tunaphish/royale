import { seededRoll } from '../random';
import { WINGS, type Arena, type Passage, type RoyaleData, type RunGameState, type RunState, type Wing } from './types';

/**
 * The Old Campus as a run sees it: this week's lit passages, wings going dark
 * at the bells, the exits from a place. Pure: everything comes from the arena
 * data, the run and what the player knows.
 */

/** Passages lit this week: a seeded share of the arena's, secret ones never. Seeded by the game and the week, not the run. */
export const litPassages = (arena: Arena, seed: number, week: number, share: number): string[] =>
  arena.passages.filter((passage) => !passage.secret && seededRoll(seed, 'lights', week, passage.id) < share).map((passage) => passage.id);

/** The order wings go dark: shuffled, with the final place's wing last. */
export const darkOrder = (finalWing: Wing, seed: number): Wing[] => [
  ...WINGS.filter((wing) => wing !== finalWing)
    .map((wing) => ({ wing, roll: seededRoll(seed, 'order', wing) }))
    .sort((a, b) => a.roll - b.roll)
    .map(({ wing }) => wing),
  finalWing,
];

/** Whether a wing has gone dark. The last one goes dark at the last bell, all but the final place. */
export const wingDark = (run: RunState, wing: Wing): boolean => run.bells > run.order.indexOf(wing);

/** Whether the last bell has rung: everything but the final place is dark. */
export const lastBellRung = (run: RunState): boolean => run.bells >= run.order.length;

export const placeDark = (run: RunState, arena: Arena, place: string): boolean =>
  place !== run.finalPlace && wingDark(run, arena.places[place].wing);

export const passageDark = (run: RunState, arena: Arena, passage: Passage): boolean =>
  !!passage.secret || !run.lit.includes(passage.id) || passage.between.some((place) => placeDark(run, arena, place));

/** What goes dark at the next bell: a wing, everything but the final place, or nothing (it's all dark). */
export const nextDark = (run: RunState): Wing | 'final' | null => {
  if (run.bells < run.order.length - 1) return run.order[run.bells];
  return run.bells === run.order.length - 1 ? 'final' : null;
};

export type Exit = { passage: Passage; to: string; dark: boolean };

/** The ways out of a place: its passages, secret ones only once known. */
export const exitsFrom = (run: RunState, data: RoyaleData, state: Pick<RunGameState, 'knows'>, place: string): Exit[] =>
  data.arena.passages
    .filter((passage) => passage.between.includes(place) && (!passage.secret || state.knows(passage.secret)))
    .map((passage) => ({
      passage,
      to: passage.between[0] === place ? passage.between[1] : passage.between[0],
      dark: passageDark(run, data.arena, passage),
    }));

/** Every place reachable from another through the arena's passages; `secret` ones count only when included. */
export const reachable = (arena: Arena, from: string, withSecret = false): Set<string> => {
  const seen = new Set([from]);
  const queue = [from];
  while (queue.length > 0) {
    const place = queue.shift()!;
    for (const passage of arena.passages) {
      if (passage.secret && !withSecret) continue;
      if (!passage.between.includes(place)) continue;
      const to = passage.between[0] === place ? passage.between[1] : passage.between[0];
      if (!seen.has(to)) {
        seen.add(to);
        queue.push(to);
      }
    }
  }
  return seen;
};
