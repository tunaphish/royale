import { describe, expect, it } from 'vitest';
import { generateWeek } from '../../../src/model/week/generate';
import { WEEK_TUNING } from '../../../src/data/week/tuning';
import type { WeekSchedule } from '../../../src/model/week/types';
import { WEEK_TEXT } from '../../../src/data/week/text';

const tuning = WEEK_TUNING.schedule;
const weeks: WeekSchedule[] = Array.from({ length: 200 }, (_, seed) => generateWeek(seed + 1, tuning));

describe('generateWeek', () => {
  it('makes the same week from the same seed', () => {
    expect(generateWeek(42, tuning)).toEqual(generateWeek(42, tuning));
  });

  it('lays sessions of the tuned lengths inside Monday to Friday, in order of start', () => {
    for (const week of weeks) {
      for (const s of week.sessions) {
        expect(s.start).toBeGreaterThanOrEqual(0);
        expect(s.start + s.activities.length).toBeLessThanOrEqual(tuning.slots);
        expect(s.activities.length).toBeGreaterThanOrEqual(tuning.length[0]);
        expect(s.activities.length).toBeLessThanOrEqual(tuning.length[1]);
        // a session is only its activities
        expect(Object.keys(s).sort()).toEqual(['activities', 'id', 'start']);
      }
      const starts = week.sessions.map((s) => s.start);
      expect(starts).toEqual([...starts].sort((a, b) => a - b));
    }
  });

  it('forks wherever a session ends: enough to choose from, and at most one of them over at once', () => {
    for (const week of weeks) {
      const ends = week.sessions.map((s) => s.start + s.activities.length);
      for (const slot of new Set([0, ...ends])) {
        if (slot === tuning.slots) continue;
        const running = week.sessions.filter((s) => s.start <= slot && slot < s.start + s.activities.length);
        expect(running.length).toBeGreaterThanOrEqual(tuning.options);
        expect(running.length).toBeLessThanOrEqual(tuning.lanes);
        expect(running.filter((s) => s.start + s.activities.length === slot + 1).length).toBeLessThanOrEqual(1);
      }
    }
  });

  it('never runs two of the same elite, infirmary or shop at once, so a fork is a real choice', () => {
    for (const week of weeks) {
      for (let slot = 0; slot < tuning.slots; slot++) {
        const special = week.sessions.map((s) => s.activities[slot - s.start]).filter((a) => a === 'elite' || a === 'infirmary' || a === 'shop');
        expect(new Set(special).size).toBe(special.length);
      }
    }
  });

  it('has the tuned number of shops in the whole week, spread over it', () => {
    const slots = new Set<number>();
    for (const week of weeks) {
      const at = week.sessions.flatMap((s) => s.activities.flatMap((a, i) => (a === 'shop' ? [s.start + i] : [])));
      expect(at).toHaveLength(tuning.shops);
      for (const slot of at) slots.add(slot);
    }
    expect(slots.size).toBe(tuning.slots - Object.keys(tuning.fixed).length);
  });

  it('throws on tuning no schedule can fit', () => {
    expect(() => generateWeek(1, { ...tuning, options: tuning.lanes + 1 })).toThrow('no schedule fits');
  });

  it('keeps the fixed slots and the rules in every session', () => {
    for (const week of weeks) {
      for (const s of week.sessions) {
        s.activities.forEach((activity, i) => {
          const slot = s.start + i;
          if (tuning.fixed[slot]) expect(activity).toBe(tuning.fixed[slot]);
          if (slot < tuning.safeSlots) expect(['elite', 'infirmary']).not.toContain(activity);
          if (tuning.noInfirmary.includes(slot)) expect(activity).not.toBe('infirmary');
          if (['elite', 'infirmary', 'shop'].includes(activity)) expect(s.activities[i - 1]).not.toBe(activity);
        });
      }
    }
  });
});

describe('the calendar', () => {
  it('has a cell for every slot of the schedule: days × slots a day', () => {
    expect(WEEK_TEXT.days.length * WEEK_TEXT.slots.length).toBe(tuning.slots);
  });
});
