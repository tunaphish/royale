import { describe, expect, it } from 'vitest';
import { generateWeek } from '../../../src/model/week/generate';
import { WEEK_TUNING } from '../../../src/data/week/tuning';
import type { WeekSchedule } from '../../../src/model/week/types';
import { WEEK_TEXT } from '../../../src/data/week/text';

const tuning = WEEK_TUNING.schedule;
const weeks: WeekSchedule[] = Array.from({ length: 200 }, (_, seed) => generateWeek(seed + 1, tuning));

/** How many sessions cover each slot. */
const cover = (week: WeekSchedule): number[] => {
  const out = Array<number>(tuning.slots).fill(0);
  for (const s of week.sessions) for (let i = 0; i < s.activities.length; i++) out[s.start + i]++;
  return out;
};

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

  it('opens Monday morning on a choice, and overlaps sessions so a pick shuts others out', () => {
    for (const week of weeks) {
      expect(week.sessions.some((s) => s.start === 0)).toBe(true);
      expect(week.sessions.length).toBeGreaterThan(1);
      expect(Math.max(...cover(week))).toBeLessThanOrEqual(tuning.lanes);
    }
    // most weeks have sessions running side by side through most of the week
    const overlapping = weeks.filter((w) => cover(w).filter((n) => n > 1).length >= tuning.slots / 2);
    expect(overlapping.length / weeks.length).toBeGreaterThan(0.8);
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
