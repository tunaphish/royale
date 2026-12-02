import { characterName } from '../data/characters';
import { calendarAt, DAY_NAMES } from './calendar';
import type { DispositionBand } from './disposition';
import type { Change, Meeting, SchoolData } from './school';
import { SOCIAL_STAT_NAMES } from './socialStats';

/** Words for the school's numbers and changes, for the screen. */

export const BAND_NAMES: Record<DispositionBand, string> = {
  hostile: 'Hostile',
  cold: 'Cold',
  neutral: 'Neutral',
  warm: 'Warm',
  close: 'Close',
};

const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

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

/** One line per change: "Wit +2, rank 2!", "Rena +1, now Warm". */
export const describeChange = (data: SchoolData, intelNames: Record<string, string>, change: Change): string => {
  switch (change.kind) {
    case 'stat': {
      const line = `${SOCIAL_STAT_NAMES[change.stat]} ${signed(change.points)}`;
      return change.rankAfter > change.rankBefore ? `${line}, rank ${change.rankAfter}!` : line;
    }
    case 'disposition': {
      const line = `${studentName(change.student)} ${signed(change.amount)}`;
      return change.bandAfter !== change.bandBefore ? `${line}, now ${BAND_NAMES[change.bandAfter]}` : line;
    }
    case 'mood':
      return change.slots > 0
        ? `${studentName(change.student)} is ${change.mood}`
        : `${studentName(change.student)} is no longer ${change.mood}`;
    case 'gold':
      return `Gold ${signed(change.amount)}`;
    case 'item': {
      const name = data.items[change.item]?.name ?? change.item;
      return change.amount > 0 ? `Got: ${name}${change.amount > 1 ? ` ×${change.amount}` : ''}` : `Gave away: ${name}`;
    }
    case 'intel':
      return `Learned: ${intelName(data, intelNames, change.intel)}`;
    case 'loseSlots':
      return `Lost: ${change.times.map(slotName).join(', ')}`;
    case 'star':
      return `★ ${data.stars[change.star]?.name ?? change.star}`;
    case 'history':
      return `${studentName(change.student)} won't forget: ${change.event}`;
    case 'bond':
      return `Bond with ${studentName(change.student)} ${signed(change.amount)}`;
  }
};

/** What the box says after a student's greeting: whether the bond will deepen, or why they won't hang out. */
export const meetingLine = (meeting: Meeting): string => {
  const name = studentName(meeting.student);
  if (meeting.star) return `★ You feel your bond with ${name} is about to deepen.`;
  if (meeting.refused === 'hostile') return `${name} turns away from you.`;
  if (meeting.refused === 'cold') return `${name} doesn't seem to want company right now.`;
  return `You don't think your bond with ${name} will deepen yet.`;
};
