import { characterName } from '../data/characters';
import { SCHOOL_TEXT as T } from '../data/school/text';
import { calendarAt, DAY_NAMES, SLOTS } from './calendar';
import type { DispositionBand } from './disposition';
import type { Change, Meeting, SchoolData } from './school';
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
 * What the box says for a change, without its numbers (the reward's
 * animation shows those): the effect's own `line` if it has one, else a stock
 * line (`SCHOOL_TEXT.changes`).
 */
export const narrateChange = (data: SchoolData, intelNames: Record<string, string>, change: Change): string => {
  if (change.line) return change.line;
  switch (change.kind) {
    case 'stat':
      return T.stats[change.stat].gain;
    case 'disposition':
      return change.amount >= 0 ? T.changes.likesMore(studentName(change.student)) : T.changes.wontForget(studentName(change.student));
    case 'gold':
      return change.amount >= 0 ? T.changes.goldIn : T.changes.goldOut;
    case 'item': {
      const name = (data.items[change.item]?.name ?? change.item).toLowerCase();
      return change.amount > 0 ? T.changes.itemIn(name) : T.changes.itemOut(name);
    }
    case 'intel':
      return T.changes.intel(intelName(data, intelNames, change.intel));
    case 'loseSlots':
      return T.changes.lostSlots(change.times.map(slotName).join(' and '));
    case 'star':
      return `★ ${data.stars[change.star]?.name ?? change.star}`;
    case 'history':
      return T.changes.history(studentName(change.student), change.event);
    case 'bond':
      return T.changes.bond(studentName(change.student));
  }
};

/** What the box says after a student's greeting: whether the bond will deepen, or why they won't hang out. */
export const meetingLine = (meeting: Meeting): string => {
  const name = studentName(meeting.student);
  if (meeting.star) return T.meeting.star(name);
  if (meeting.refused) return T.meeting[meeting.refused](name);
  return T.meeting.notYet(name);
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
