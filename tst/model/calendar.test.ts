import { describe, expect, it } from 'vitest';
import { advance, calendarAt, daysUntilRoyale, nextWeekStart, slotsToLose, SLOTS_PER_WEEK, timeOf } from '../../src/model/calendar';

describe('calendarAt', () => {
  it('starts on the first Saturday, one slot a day', () => {
    expect(SLOTS_PER_WEEK).toBe(6);
    expect(calendarAt(0)).toEqual({
      time: 0, week: 1, day: 'sat', slot: 'day', weekend: true, dayStart: true, lastOfWeek: false,
    });
    expect(calendarAt(1)).toMatchObject({ day: 'sun', dayStart: true });
  });

  it('ends the week on Thursday', () => {
    expect(calendarAt(5)).toMatchObject({ week: 1, day: 'thu', weekend: false, lastOfWeek: true });
    expect(calendarAt(6)).toMatchObject({ week: 2, day: 'sat' });
  });

  it('round-trips with timeOf', () => {
    for (let time = 0; time < SLOTS_PER_WEEK * 2; time++) {
      const { week, day, slot } = calendarAt(time);
      expect(timeOf(week, day, slot)).toBe(time);
    }
  });
});

describe('advance', () => {
  it('moves to the next slot', () => {
    expect(advance(0, [])).toEqual({ time: 1, skipped: [], royale: false });
  });

  it('skips lost slots', () => {
    expect(advance(2, [3, 4])).toEqual({ time: 5, skipped: [3, 4], royale: false });
  });

  it('says when the royale comes first', () => {
    expect(advance(5, [])).toEqual({ time: 6, skipped: [], royale: true });
    expect(advance(3, [4, 5])).toEqual({ time: 6, skipped: [4, 5], royale: true });
  });

  it('finds the next week', () => {
    expect(nextWeekStart(0)).toBe(6);
    expect(nextWeekStart(5)).toBe(6);
    expect(nextWeekStart(6)).toBe(12);
  });
});

describe('daysUntilRoyale', () => {
  it('counts down from six on Saturday to one on Thursday', () => {
    expect(daysUntilRoyale(0)).toBe(6);
    expect(daysUntilRoyale(5)).toBe(1);
    expect(daysUntilRoyale(6)).toBe(6);
  });
});

describe('slotsToLose', () => {
  it('takes the next slots that are not already lost', () => {
    expect(slotsToLose(2, 2, [3])).toEqual([4, 5]);
  });

  it('stops at Thursday', () => {
    expect(slotsToLose(3, 5, [])).toEqual([4, 5]);
    expect(slotsToLose(5, 1, [])).toEqual([]);
  });
});
