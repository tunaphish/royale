import { pickWeighted } from '../random';
import type { Activity, ScheduleTuning, WeekSchedule } from './types';

/**
 * Generating the week ("The duel master's schedule" in `docs/features/004-duel-week.md`),
 * and only here: everything else reads the finished `WeekSchedule`, so this
 * can be swapped out without touching the rest.
 *
 * It plays like a Slay the Spire map: a camp is a stretch with no choices in
 * it, and where one ends is a fork, onto whatever is running then.
 *
 * 1. Lay camps along a few lanes, each lane a row of camps one after another,
 *    sometimes with an empty slot between. Lay them again until every place
 *    a camp ends is a real fork (`forksWell`).
 * 2. Put the week's shops in slots picked at random, then roll the rest of the
 *    camps' activities from weights, with the fixed slots and rules.
 */

/** A repeatable stream of rolls in [0, 1) from a seed (mulberry32). */
export const rolls = (seed: number): (() => number) => {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Activities that can't follow themselves, nor run in two camps at once. */
const SPECIAL: ReadonlySet<Activity> = new Set(['elite', 'infirmary']);

/** A camp before its activities: its first slot and its last. */
type Span = { lane: number; start: number; end: number };

/** How many times the camps are laid before giving up: only tuning that can't work gets there. */
const TRIES = 2000;

/** The week's schedule, from a seed: the same seed always makes the same week. */
export const generateWeek = (seed: number, tuning: ScheduleTuning): WeekSchedule => {
  const roll = rolls(seed);
  const spans = layCamps(tuning, roll);
  const shops = placeShops(spans, tuning, roll);
  const activities: Activity[][] = spans.map(() => []);
  // slot by slot, so a camp's roll knows what the camps beside it hold
  for (let slot = 0; slot < tuning.slots; slot++) {
    const beside: Activity[] = [];
    spans.forEach((span, i) => {
      if (slot < span.start || slot > span.end) return;
      const activity = shops.has(`${i}:${slot}`) ? 'shop' : rollActivity(slot, activities[i][activities[i].length - 1] ?? null, beside, tuning, roll);
      activities[i].push(activity);
      beside.push(activity);
    });
  }
  return { sessions: spans.map(({ start }, i) => ({ id: `session-${i}`, start, activities: activities[i] })) };
};

/** Step 1: every lane's camps, in order of start, laid until they fork well. */
const layCamps = (tuning: ScheduleTuning, roll: () => number): Span[] => {
  for (let tries = 0; tries < TRIES; tries++) {
    const spans = Array.from({ length: tuning.lanes }, (_, lane) => layLane(lane, tuning, roll)).flat();
    if (forksWell(spans, tuning)) return spans.sort((a, b) => a.start - b.start || a.lane - b.lane);
  }
  throw new Error('[week] no schedule fits the tuning (data/week/tuning.ts)');
};

const layLane = (lane: number, { slots, length: [shortest, longest], gap }: ScheduleTuning, roll: () => number): Span[] => {
  const out: Span[] = [];
  let at = 0;
  while (at < slots) {
    if (roll() < gap) at += 1;
    const room = slots - at;
    if (room < shortest) break;
    let length = Math.min(room, shortest + Math.floor(roll() * (longest - shortest + 1)));
    // no room for another camp after it: it runs to the week's end, if it can
    if (room - length < shortest && room <= longest) length = room;
    out.push({ lane, start: at, end: at + length - 1 });
    at += length;
  }
  return out;
};

/**
 * Whether Monday morning, and every slot after a camp ends, is a real fork:
 * camps to choose between, and at most one of them over at once (a string of
 * one-slot stays is picking what's best each time, with nothing to plan).
 */
const forksWell = (spans: Span[], { slots, options }: ScheduleTuning): boolean => {
  const forks = new Set([0, ...spans.map(({ end }) => end + 1)]);
  forks.delete(slots);
  return [...forks].every((slot) => {
    const running = spans.filter(({ start, end }) => start <= slot && slot <= end);
    return running.length >= options && running.filter(({ end }) => end === slot).length <= 1;
  });
};

/**
 * Step 2, first: the week's shops, as `camp:slot`, anywhere but the fixed
 * slots: never two in the same slot, nor one after another in a camp.
 */
const placeShops = (spans: Span[], tuning: ScheduleTuning, roll: () => number): Set<string> => {
  const free = spans.flatMap(({ start, end }, camp) =>
    Array.from({ length: end - start + 1 }, (_, i) => ({ camp, slot: start + i }))).filter(({ slot }) => !tuning.fixed[slot]);
  const shops: typeof free = [];
  while (shops.length < tuning.shops && free.length > 0) {
    const [pick] = free.splice(Math.floor(roll() * free.length), 1);
    if (shops.some((s) => s.slot === pick.slot || (s.camp === pick.camp && Math.abs(s.slot - pick.slot) === 1))) continue;
    shops.push(pick);
  }
  return new Set(shops.map(({ camp, slot }) => `${camp}:${slot}`));
};

/**
 * Step 2, the rest: the fixed slot's activity, or a weighted roll rerolled while it
 * breaks a rule. `before` is what the camp holds just before it, `beside`
 * what the camps running alongside hold in the same slot.
 */
const rollActivity = (slot: number, before: Activity | null, beside: Activity[], tuning: ScheduleTuning, roll: () => number): Activity => {
  const fixed = tuning.fixed[slot];
  if (fixed) return fixed;
  const weights = Object.entries(tuning.weights) as [Activity, number][];
  const breaks = (activity: Activity): boolean =>
    (slot < tuning.safeSlots && (activity === 'elite' || activity === 'infirmary'))
    || (activity === 'infirmary' && tuning.noInfirmary.includes(slot))
    || (SPECIAL.has(activity) && (activity === before || beside.includes(activity)));
  for (let tries = 0; tries < 30; tries++) {
    const pick = pickWeighted(weights, ([, w]) => w, roll())?.[0] ?? 'training';
    if (!breaks(pick)) return pick;
  }
  return 'training';
};
