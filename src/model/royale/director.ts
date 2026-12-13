import { dispositionBand } from '../disposition';
import { pickWeighted, seededRoll } from '../random';
import type { RunContext, RunState } from './types';

/**
 * The director (PoC): students have no places yet, so it decides who the
 * player meets and who falls off screen. It puts a student into each
 * situation when the player arrives where it is (preferring students not met
 * yet, and swapping in a thread's payoff once it's ready), and knocks
 * students out at each bell along a curve, holding back anyone with an open
 * thread so their payoff gets its chance.
 */

const rollOf = (run: RunState) => (...keys: (string | number)[]): number =>
  seededRoll(run.seed, 'director', run.week, run.beat, ...keys);

export const alive = (run: RunState): string[] => Object.keys(run.students).filter((id) => !run.students[id].out).sort();

/** Students in a storylet that hasn't played yet: they're spoken for. */
const spokenFor = (run: RunState): Set<string> =>
  new Set(Object.entries(run.cast).filter(([dealt]) => !run.played.includes(dealt)).map(([, student]) => student));

/** A thread's payoff this place could play now: a thread old enough, with a student still standing. */
const readyPayoff = (run: RunState, ctx: RunContext): { storylet: string; student: string } | undefined => {
  const { storylets, tuning } = ctx.data;
  const used = new Set(Object.values(run.dealt).flat());
  const busy = spokenFor(run);
  for (const student of alive(run)) {
    const thread = run.threads[student];
    if (!thread || busy.has(student) || run.beat - thread.beat < tuning.payoffAfter) continue;
    const storylet = Object.keys(storylets).find((id) => storylets[id].kind === 'payoff' && storylets[id].thread === thread.kind && !used.has(id));
    if (storylet) return { storylet, student };
  }
  return undefined;
};

/** Puts students into the situations at a place the player has just reached. At most one payoff takes a situation's place. */
export const castPlace = (run: RunState, ctx: RunContext, place: string): void => {
  const { storylets } = ctx.data;
  const roll = rollOf(run);
  const dealt = run.dealt[place] ?? [];
  let payoffDone = false;
  dealt.forEach((id, i) => {
    const def = storylets[id];
    const key = `${place}:${id}`;
    if (def.kind !== 'situation' || run.cast[key] || run.played.includes(key)) return;
    const payoff = payoffDone ? undefined : readyPayoff(run, ctx);
    if (payoff) {
      payoffDone = true;
      dealt[i] = payoff.storylet;
      run.cast[`${place}:${payoff.storylet}`] = payoff.student;
      return;
    }
    const busy = spokenFor(run);
    const fits = alive(run).filter((student) =>
      !busy.has(student) && (!def.bands || def.bands.includes(dispositionBand(ctx.state.disposition(student)))));
    const student = pickWeighted(fits, (s) => (run.met.includes(s) ? 1 : 3), roll('cast', key));
    if (student) run.cast[key] = student;
  });
};

/**
 * Who walks in on the player after a beat at their place, if anyone: a
 * student standing and not spoken for, favouring one with a thread old enough
 * to come due, then one not met yet.
 */
export const pickArrival = (run: RunState, ctx: RunContext): string | undefined => {
  const { tuning } = ctx.data;
  const roll = rollOf(run);
  if (roll('arrival', run.you.place) >= tuning.arrival) return undefined;
  const busy = spokenFor(run);
  const fits = alive(run).filter((s) => !busy.has(s));
  const due = (s: string) => !!run.threads[s] && run.beat - run.threads[s].beat >= tuning.payoffAfter;
  return pickWeighted(fits, (s) => (due(s) ? 4 : run.met.includes(s) ? 1 : 3), roll('arrival-who'));
};

/** A student falls: out, in order, and no longer in anything waiting for them. */
export const fall = (run: RunState, student: string, by: string): void => {
  run.students[student].out = { beat: run.beat, by };
  run.fallen.push(student);
  delete run.threads[student];
};

/** Off screen at a bell: students fall until as many are standing as the curve says. The winner of each loses HP. */
export const fallAtBell = (run: RunState, ctx: RunContext): void => {
  const { tuning } = ctx.data;
  const roll = rollOf(run);
  const target = tuning.standing[run.bells - 1] ?? tuning.standing[tuning.standing.length - 1] ?? 0;
  for (let guard = 0; alive(run).length > target && guard < 20; guard++) {
    const standing = alive(run);
    const busy = spokenFor(run);
    const free = standing.filter((s) => !run.threads[s] && !busy.has(s));
    const pool = free.length > 0 ? free : standing;
    const loser = pickWeighted(pool, (s) => tuning.studentHp - run.students[s].hp + 10, roll('loser', guard))!;
    const others = standing.filter((s) => s !== loser);
    const winner = pickWeighted(others, (s) => run.students[s].hp, roll('winner', guard));
    fall(run, loser, winner ?? 'dark');
    if (winner) {
      const [min, max] = tuning.winnerLoss;
      const w = run.students[winner];
      w.hp = Math.max(1, w.hp - (min + Math.floor(roll('loss', guard) * (max - min + 1))));
    }
  }
};
