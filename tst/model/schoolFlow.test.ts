import { describe, expect, it } from 'vitest';
import { GameState } from '../../src/state/gameState';
import { newGameState } from '../../src/data/new-game';
import { SLOTS_PER_WEEK, timeOf } from '../../src/model/calendar';
import { when } from '../../src/model/conditions';
import { eventFlag, type SchoolData } from '../../src/model/school';
import { afterStep, lostStory, nextSlotStep, slotAfter, startSlotProgress, type SlotProgress, type SlotStep } from '../../src/model/schoolFlow';

/** Only scripted events, so nothing depends on a roll: the opening (week 1) and the thief's grudge (once humiliated). */
const DATA: SchoolData = {
  items: {},
  locations: { cafeteria: { name: 'Cafeteria', background: 'bg' } },
  activities: {},
  students: { thief: { location: 'cafeteria', greeting: 'greet-thief', gifts: { loved: [], hated: [] } } },
  hangouts: {},
  stars: { 'thief-1': { student: 'thief', name: 'Grudge', hint: '', when: when.history('humiliated') } },
  events: {
    opening: { scene: 'opening', always: true, when: when.week(1) },
    grudge: { scene: 'thief-1', star: 'thief-1' },
  },
  briefing: 'briefing',
  lostDays: { away: 'lost' },
};

const fresh = () => new GameState(newGameState());

/** Runs a slot through, doing each step as the scene would (an event marks itself played), until the player's turn or the next slot. */
const runSlot = (state: GameState, progress: SlotProgress): SlotStep['kind'][] => {
  const steps: SlotStep['kind'][] = [];
  for (let guard = 0; guard < 20; guard++) {
    const step = nextSlotStep(DATA, state, progress);
    steps.push(step.kind);
    if (step.kind === 'control' || step.kind === 'next') break;
    if (step.kind === 'event' && step.played.kind === 'event') {
      state.setFlag(eventFlag(step.played.event), true);
      const star = DATA.events[step.played.event].star;
      if (star) state.lightStar(star);
    }
    progress = afterStep(progress, step);
  }
  return steps;
};

describe('a school slot', () => {
  it("starts a day on its card, then gives the player their turn", () => {
    const state = fresh();
    state.setFlag(eventFlag('opening'), true);
    expect(runSlot(state, startSlotProgress('all'))).toEqual(['card', 'control']);
  });

  it('shows no card mid-day', () => {
    const state = fresh();
    state.setFlag(eventFlag('opening'), true);
    expect(runSlot(state, startSlotProgress('none'))).toEqual(['control']);
  });

  it("plays the day's events one after another, then one card, then the player's turn", () => {
    const state = fresh();
    state.addHistory('thief', 'humiliated');
    expect(runSlot(state, startSlotProgress('scripted'))).toEqual(['card', 'event', 'event', 'later', 'control']);
  });

  it('plays an event that lights a ready star even mid-day', () => {
    const state = fresh();
    state.setFlag(eventFlag('opening'), true);
    state.addHistory('thief', 'humiliated');
    expect(runSlot(state, startSlotProgress('none'))).toEqual(['event', 'later', 'control']);
  });

  it('plays a lost slot out after its card, and nothing else happens', () => {
    const state = fresh();
    state.addHistory('thief', 'humiliated');
    state.loseSlots([state.calendar.time], 'injury');
    expect(runSlot(state, startSlotProgress('all'))).toEqual(['card', 'lost', 'next']);
  });
});

describe('slotAfter', () => {
  it('goes on to the next day, with its events, and to Friday after the last', () => {
    expect(slotAfter(timeOf(1, 'sat', 'day'))).toEqual({ kind: 'slot', time: timeOf(1, 'sun', 'day'), events: 'all' });
    expect(slotAfter(SLOTS_PER_WEEK - 1)).toEqual({ kind: 'friday' });
  });

  it("goes into a lost slot rather than skipping it (it plays itself out)", () => {
    expect(slotAfter(0)).toEqual({ kind: 'slot', time: 1, events: 'all' });
  });
});

describe('lostStory', () => {
  it("plays the reason's story, from `again` when the slot before was lost the same way", () => {
    const data = { ...DATA, lostDays: { away: 'lost-away', injury: 'lost-injury' } };
    const calendar = { time: 3, lostSlots: [2, 3], lostWhy: { 2: 'injury', 3: 'injury' } };
    expect(lostStory(data, { ...calendar, time: 2 })).toEqual({ story: 'lost-injury' });
    expect(lostStory(data, calendar)).toEqual({ story: 'lost-injury', knot: 'again' });
    expect(lostStory(data, { time: 3, lostSlots: [2, 3], lostWhy: { 2: 'injury' } })).toEqual({ story: 'lost-away' });
    expect(lostStory(data, { time: 3, lostSlots: [3], lostWhy: { 3: 'flu' } })).toEqual({ story: 'lost-away' });
  });
});
