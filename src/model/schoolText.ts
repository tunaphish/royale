import { characterName } from '../data/characters';
import { calendarAt, DAY_NAMES } from './calendar';
import type { DispositionBand } from './disposition';
import type { Change, Meeting, SchoolData } from './school';
import { SOCIAL_STAT_NAMES, type SocialStat } from './socialStats';

/** Words for the school's numbers and changes, for the screen. */

export const BAND_NAMES: Record<DispositionBand, string> = {
  hostile: 'Hostile',
  cold: 'Cold',
  neutral: 'Neutral',
  warm: 'Warm',
  close: 'Close',
};


/** "Monday afternoon" */
export const slotName = (time: number): string => {
  const { day, slot } = calendarAt(time);
  return `${DAY_NAMES[day]} ${slot}`;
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
 * line. Placeholder wording.
 */
export const narrateChange = (data: SchoolData, intelNames: Record<string, string>, change: Change): string => {
  if (change.line) return change.line;
  switch (change.kind) {
    case 'stat':
      return SOCIAL_STAT_LINES[change.stat].gain;
    case 'disposition':
      return change.amount >= 0
        ? `${studentName(change.student)} seems to like you a little more.`
        : `${studentName(change.student)} won't forget this.`;
    case 'mood':
      return change.slots > 0
        ? `${studentName(change.student)} is ${change.mood}.`
        : `${studentName(change.student)} is no longer ${change.mood}.`;
    case 'gold':
      return change.amount >= 0 ? 'You pocket a few coins.' : 'You hand over a few coins.';
    case 'item': {
      const name = (data.items[change.item]?.name ?? change.item).toLowerCase();
      return change.amount > 0 ? `You got a ${name}.` : `You hand over the ${name}.`;
    }
    case 'intel':
      return `You learned about ${intelName(data, intelNames, change.intel)}.`;
    case 'loseSlots':
      return `You lose ${change.times.map(slotName).join(' and ')}.`;
    case 'star':
      return `★ ${data.stars[change.star]?.name ?? change.star}`;
    case 'history':
      return `${studentName(change.student)} won't forget being ${change.event}.`;
    case 'bond':
      return `You and ${studentName(change.student)} grow a little closer.`;
  }
};

/** What the box says when a social stat goes up, and when it reaches a new rank. Placeholder wording. */
export const SOCIAL_STAT_LINES: Record<SocialStat, { gain: string; rank: string }> = {
  nerve: { gain: 'You feel a little braver.', rank: 'Your nerve has grown. Few things scare you now.' },
  wit: { gain: 'You feel a little sharper.', rank: 'Your wit has grown. Ideas come quicker now.' },
  charm: { gain: 'You feel a little more charming.', rank: 'Your charm has grown. People lean in when you talk.' },
};

/** What the box says after a student's greeting: whether the bond will deepen, or why they won't hang out. */
export const meetingLine = (meeting: Meeting): string => {
  const name = studentName(meeting.student);
  if (meeting.star) return `★ You feel your bond with ${name} is about to deepen.`;
  if (meeting.refused === 'hostile') return `${name} turns away from you.`;
  if (meeting.refused === 'cold') return `${name} doesn't seem to want company right now.`;
  return `You don't think your bond with ${name} will deepen yet.`;
};

/**
 * A reward the screen shows, not just says: bond and stats as a note on the
 * stage, gold as a pop-up, stats and ranks with a banner too.
 */
export type Reward =
  | { kind: 'bond'; student: string; amount: number }
  | { kind: 'gold'; amount: number; total: number }
  | { kind: 'stat'; stat: SocialStat; points: number }
  | { kind: 'rank'; stat: SocialStat; rank: number };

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

/** A Persona-style banner for a stat reward: "Wit up!", "Wit rank 2!". Placeholder wording. */
export const bannerText = (reward: Reward): string | undefined => {
  if (reward.kind === 'stat') return `${SOCIAL_STAT_NAMES[reward.stat]} up!`;
  if (reward.kind === 'rank') return `${SOCIAL_STAT_NAMES[reward.stat]} rank ${reward.rank}!`;
  return undefined;
};

/** One step of what a scene or activity did, shown in the box until the player taps on; its reward plays as it shows. */
export type Beat = { text: string; reward?: Reward };

/**
 * What a scene or activity did, as beats, each narrated without numbers
 * (`narrateChange`): `lead` first if there is one (the plain hangout's line,
 * which carries the bond that comes with it), then one beat per change, and
 * one more for each new rank. `gold` is the player's gold after the changes.
 */
export const beatsFor = (
  data: SchoolData,
  intelNames: Record<string, string>,
  changes: readonly Change[],
  gold: number,
  lead?: string,
): Beat[] => {
  const beats: Beat[] = [];
  let rest = changes;
  if (lead !== undefined) {
    const [first] = changes;
    if (first?.kind === 'bond') {
      beats.push({ text: lead, reward: rewardsOf(first, gold)[0] });
      rest = changes.slice(1);
    } else {
      beats.push({ text: lead });
    }
  }
  for (const change of rest) {
    const rewards = rewardsOf(change, gold);
    if (rewards.length === 0) {
      beats.push({ text: narrateChange(data, intelNames, change) });
      continue;
    }
    for (const reward of rewards) {
      beats.push({ text: reward.kind === 'rank' ? SOCIAL_STAT_LINES[reward.stat].rank : narrateChange(data, intelNames, change), reward });
    }
  }
  return beats;
};
