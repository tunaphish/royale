import { pickWeighted } from '../random';
import type { Activity, ScheduleTuning, Session, WeekSchedule } from './types';

/**
 * Generating the week ("The duel master's schedule" in `docs/features/004-duel-week.md`),
 * and only here: everything else reads the finished `WeekSchedule`, so this
 * can be swapped out without touching the rest.
 *
 * 1. Lay sessions along a few lanes, each lane a row of sessions one after
 *    another, sometimes with an empty slot between. Lanes start apart, so
 *    sessions in different lanes overlap: joining one shuts out the others.
 * 2. Roll each session's activities from weights, with the fixed slots and rules.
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

/** Activities that can't follow themselves. */
const SPECIAL: ReadonlySet<Activity> = new Set(['elite', 'infirmary', 'shop']);

/** Who runs sessions and who signs up. */
export type Cast = { instructors: readonly string[]; students: readonly string[]; studentsPerSession: number };

/** The week's schedule, from a seed: the same seed always makes the same week. */
export const generateWeek = (seed: number, tuning: ScheduleTuning, cast: Cast): WeekSchedule => {
  const roll = rolls(seed);
  const instructors = shuffled(cast.instructors, roll);
  const sessions: Session[] = [];
  for (const [start, length] of layLanes(tuning, roll)) {
    const activities: Activity[] = [];
    for (let i = 0; i < length; i++) activities.push(rollActivity(start + i, activities[i - 1] ?? null, tuning, roll));
    sessions.push({
      id: `session-${sessions.length}`,
      start,
      activities,
      instructor: instructors[sessions.length % instructors.length] ?? '',
      students: shuffled(cast.students, roll).slice(0, cast.studentsPerSession),
    });
  }
  return { sessions: sessions.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id)) };
};

/** Step 1: each lane's sessions, as [start, length]. A stretch too short for a session at a lane's end stays empty. */
const layLanes = (tuning: ScheduleTuning, roll: () => number): [number, number][] => {
  const { slots, lanes, length: [shortest, longest], gap, stagger } = tuning;
  const out: [number, number][] = [];
  for (let lane = 0; lane < lanes; lane++) {
    // the first lane starts Monday morning; the others up to `stagger` late, so boundaries fall apart
    let at = lane === 0 ? 0 : Math.floor(roll() * (stagger + 1));
    while (at < slots) {
      if (at > 0 && roll() < gap) at += 1;
      const length = Math.min(slots - at, shortest + Math.floor(roll() * (longest - shortest + 1)));
      if (length < shortest) break;
      out.push([at, length]);
      at += length;
    }
  }
  return out;
};

/**
 * Step 2, and a dead slot's roll when the player reaches it (`run.ts`): the
 * fixed slot's activity, or a weighted roll rerolled while it breaks a rule.
 * `before` is the activity played just before it, if known.
 */
export const rollActivity = (slot: number, before: Activity | null, tuning: ScheduleTuning, roll: () => number): Activity => {
  const fixed = tuning.fixed[slot];
  if (fixed) return fixed;
  const weights = Object.entries(tuning.weights) as [Activity, number][];
  const breaks = (activity: Activity): boolean =>
    (slot < tuning.safeSlots && (activity === 'elite' || activity === 'infirmary'))
    || (activity === 'infirmary' && tuning.noInfirmary.includes(slot))
    || (SPECIAL.has(activity) && activity === before);
  for (let tries = 0; tries < 30; tries++) {
    const pick = pickWeighted(weights, ([, w]) => w, roll())?.[0] ?? 'training';
    if (!breaks(pick)) return pick;
  }
  return 'training';
};

const shuffled = <T>(items: readonly T[], roll: () => number): T[] => {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(roll() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
