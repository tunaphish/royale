import { advance, calendarAt } from './calendar';
import type { ConditionState } from './conditions';
import { seededRoll } from './random';
import { pickDayEvent, scriptedEvent, starEvent, type PlayedScene, type SchoolData } from './school';

/**
 * The order a school slot plays out until the player acts (`School.startSlot`),
 * as a pure function: the scene asks for the next step, does it, notes it
 * with `afterStep`, and asks again until it's the player's turn or the slot
 * is lost.
 */

/**
 * Which events can happen as a slot starts: `all` when a day starts (the
 * day's event is rolled), `scripted` after a reload or a new game (only
 * `always` events, so random ones aren't rolled twice), `none` mid-day.
 * Events that light a star can always happen.
 */
export type DayEvents = 'all' | 'scripted' | 'none';

/** What has happened so far in the slot. */
export type SlotProgress = {
  /** Which day events can still happen: the first scene uses them up. */
  events: DayEvents;
  /** The day's card has shown (or the slot doesn't start a day). */
  carded: boolean;
  /** A scene has played this slot, so a card says so before the player's turn. */
  happened: boolean;
  /** That card has shown. */
  laterShown: boolean;
  /** A lost slot's story has played. */
  lostPlayed: boolean;
};

export type SlotStep =
  /** The day's card ("Six days until the royale"). */
  | { kind: 'card' }
  /** A lost slot: its story (`SchoolData.lostDays`). */
  | { kind: 'lost' }
  /** An event plays on its own: the day's, or one that lights a ready star. */
  | { kind: 'event'; played: PlayedScene }
  /** One card after whatever happened (`SCHOOL_TEXT.card.later`). */
  | { kind: 'later' }
  /** The player's turn: the map (or the place, after a reload there). */
  | { kind: 'control' }
  /** Nothing more here: on to the next slot (a lost slot, once played). */
  | { kind: 'next' };

/** What the slot reads: the conditions, and the calendar's time, seed and lost slots. */
export type SlotState = ConditionState & {
  readonly calendar: { readonly time: number; readonly seed: number; readonly lostSlots: readonly number[] };
};

/** A slot starting, with these events possible. The day's card shows only if events can happen (a day starts). */
export const startSlotProgress = (events: DayEvents): SlotProgress => ({
  events,
  carded: events === 'none',
  happened: false,
  laterShown: false,
  lostPlayed: false,
});

/** What happens next on its own: the day's event (per `events`, rolled from the save's seed), else an event that lights a ready star. */
export const happening = (data: SchoolData, state: SlotState, events: DayEvents): PlayedScene | undefined => {
  const { time, seed } = state.calendar;
  if (events !== 'none') {
    const rolls: [number, number] = [seededRoll(seed, 'event', time, 0), seededRoll(seed, 'event', time, 1)];
    const event = events === 'all' ? pickDayEvent(data, state, rolls) : scriptedEvent(data, state);
    if (event) return { kind: 'event', event };
  }
  const star = starEvent(data, state);
  return star ? { kind: 'event', event: star } : undefined;
};

/**
 * The next step of the slot: the day's card first; a lost slot then plays
 * itself out and nothing else happens; otherwise the events, one after
 * another (the day's, then any that light a ready star, checked again after
 * each), one card after them if any played, then the player's turn.
 */
export const nextSlotStep = (data: SchoolData, state: SlotState, progress: SlotProgress): SlotStep => {
  if (!progress.carded) return { kind: 'card' };
  if (state.calendar.lostSlots.includes(state.calendar.time)) return progress.lostPlayed ? { kind: 'next' } : { kind: 'lost' };
  const played = happening(data, state, progress.events);
  if (played) return { kind: 'event', played };
  if (progress.happened && !progress.laterShown) return { kind: 'later' };
  return { kind: 'control' };
};

/** The slot's progress once a step is done. */
export const afterStep = (progress: SlotProgress, step: SlotStep): SlotProgress => {
  switch (step.kind) {
    case 'card':
      return { ...progress, carded: true };
    case 'lost':
      return { ...progress, lostPlayed: true };
    case 'event':
      // the day's events are used up by the first scene; star events are still checked
      return { ...progress, events: 'none', happened: true };
    case 'later':
      return { ...progress, laterShown: true };
    default:
      return progress;
  }
};

/**
 * What comes after a slot: the next one, lost or not (a lost one plays itself
 * out), with the day's events if it starts a day; or Friday (the briefing,
 * then the royale) when the week is over.
 */
export const slotAfter = (time: number): { kind: 'friday' } | { kind: 'slot'; time: number; events: DayEvents } => {
  const next = advance(time, []);
  if (next.royale) return { kind: 'friday' };
  return { kind: 'slot', time: next.time, events: calendarAt(next.time).dayStart ? 'all' : 'none' };
};

/**
 * The story a lost slot plays: the one for why it was lost
 * (`SchoolData.lostDays`, `away`'s if that reason has none), from its `again`
 * knot when the slot before was lost the same way.
 */
export const lostStory = (
  data: SchoolData,
  calendar: { readonly time: number; readonly lostSlots: readonly number[]; readonly lostWhy: Readonly<Record<number, string>> },
): { story: string; knot?: string } => {
  const { time, lostSlots, lostWhy } = calendar;
  const why = lostWhy[time] ?? 'away';
  const story = data.lostDays[why] ?? data.lostDays.away;
  const again = lostSlots.includes(time - 1) && (lostWhy[time - 1] ?? 'away') === why;
  return again ? { story, knot: 'again' } : { story };
};
