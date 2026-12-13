import { describe, expect, it } from 'vitest';
import { bannerText, intelName, rewardsOf, slotName } from '../../src/model/schoolText';
import type { SchoolData } from '../../src/model/school';

const DATA: SchoolData = {
  items: { pie: { name: 'Pie', price: 5 } },
  locations: {},
  activities: {},
  students: { rena: { location: 'cafeteria', greeting: '', gifts: { loved: [], hated: [] } } },
  hangouts: {},
  stars: { 'rena-1': { student: 'rena', name: 'First words', hint: '' } },
  events: {},
  briefing: '',
  lostDays: { away: '' },
};
const INTEL = { deck: "{student}'s deck", rules: 'The rules' };

describe('schoolText', () => {
  it('names slots', () => {
    expect(slotName(0)).toBe('Saturday');
    expect(slotName(3)).toBe('Tuesday');
    expect(slotName(6)).toBe('Saturday');
  });

  it('names intel, filling in the student', () => {
    expect(intelName(DATA, INTEL, 'deck:rena')).toBe("Rena's deck");
    expect(intelName(DATA, INTEL, 'rules')).toBe('The rules');
    expect(intelName(DATA, INTEL, 'unknown')).toBe('unknown');
  });
});

describe('rewards', () => {
  it('finds the rewards in a change, a new rank as its own', () => {
    expect(rewardsOf({ kind: 'bond', student: 'rena', amount: 1 }, 0)).toEqual([{ kind: 'bond', student: 'rena', amount: 1 }]);
    expect(rewardsOf({ kind: 'gold', amount: 8 }, 20)).toEqual([{ kind: 'gold', amount: 8, total: 20 }]);
    expect(rewardsOf({ kind: 'stat', stat: 'wit', points: 2, rankBefore: 1, rankAfter: 2 }, 0)).toEqual([
      { kind: 'stat', stat: 'wit', points: 2 },
      { kind: 'rank', stat: 'wit', rank: 2 },
    ]);
    expect(rewardsOf({ kind: 'intel', intel: 'rules' }, 0)).toEqual([]);
  });

  it('words banners for stats and ranks', () => {
    expect(bannerText({ kind: 'stat', stat: 'wit', points: 2 })).toBe('Wit up!');
    expect(bannerText({ kind: 'rank', stat: 'wit', rank: 2 })).toBe('Wit rank 2!');
    expect(bannerText({ kind: 'gold', amount: 1, total: 1 })).toBeUndefined();
    expect(bannerText({ kind: 'star', student: 'rena' })).toBe('★ Your bond with Rena deepened!');
  });
});
