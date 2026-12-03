import { characterName } from '../data/characters';
import { SCHOOL_TEXT as T } from '../data/school/text';
import { calendarAt, DAY_NAMES, SLOTS } from './calendar';
import type { DispositionBand } from './disposition';
import type { Change, SchoolData } from './school';
import { SOCIAL_STAT_NAMES, type SocialStat } from './socialStats';

/** The school's changes and rewards as words for the screen. The words themselves are in `data/school/text.ts`. */

export const BAND_NAMES: Record<DispositionBand, string> = T.bands;


/** "Monday", or "Monday afternoon" when days have more than one slot. */
export const slotName = (time: number): string => {
  const { day, slot } = calendarAt(time);
  return SLOTS.length === 1 ? DAY_NAMES[day] : `${DAY_NAMES[day]} ${slot}`;
};

/** A student's name, from `data/characters.ts`. */
export const studentName = (student: string): string => characterName(student);

/** An intel ID as words: `deck:rena` is "Rena's deck". */
export const intelName = (data: SchoolData, names: Record<string, string>, intel: string): string => {
  const [base, student] = intel.split(':');
  const name = names[base] ?? base;
  return student ? name.replace('{student}', studentName(student)) : name;
};

/**
 * A reward the screen shows, not just says: bond and stats as a note on the
 * stage, gold as a pop-up, stats and ranks with a banner too.
 */
export type Reward =
  | { kind: 'bond'; student: string; amount: number }
  | { kind: 'gold'; amount: number; total: number }
  | { kind: 'stat'; stat: SocialStat; points: number }
  | { kind: 'rank'; stat: SocialStat; rank: number }
  /** A star lit: the bond with the student deepened. */
  | { kind: 'star'; student: string };

/**
 * The rewards in a change, in the order they show: a stat that reached a new
 * rank is two (the points, then the rank). `gold` is the player's gold now,
 * for the pop-up. Other changes aren't rewards.
 */
export const rewardsOf = (change: Change, gold: number): Reward[] => {
  switch (change.kind) {
    case 'bond':
      return [{ kind: 'bond', student: change.student, amount: change.amount }];
    case 'gold':
      return [{ kind: 'gold', amount: change.amount, total: gold }];
    case 'stat':
      return change.rankAfter > change.rankBefore
        ? [{ kind: 'stat', stat: change.stat, points: change.points }, { kind: 'rank', stat: change.stat, rank: change.rankAfter }]
        : [{ kind: 'stat', stat: change.stat, points: change.points }];
    default:
      return [];
  }
};

/** A Persona-style banner for a stat reward: "Wit up!", "Wit rank 2!". */
export const bannerText = (reward: Reward): string | undefined => {
  if (reward.kind === 'stat') return T.banner.up(SOCIAL_STAT_NAMES[reward.stat]);
  if (reward.kind === 'rank') return T.banner.rank(SOCIAL_STAT_NAMES[reward.stat], reward.rank);
  if (reward.kind === 'star') return T.rankUp(studentName(reward.student));
  return undefined;
};
