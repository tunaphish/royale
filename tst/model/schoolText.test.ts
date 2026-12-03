import { describe, expect, it } from 'vitest';
import { bannerText, intelName, meetingLine, narrateChange, rewardsOf, slotName } from '../../src/model/schoolText';
import type { SchoolData } from '../../src/model/school';

const DATA: SchoolData = {
  items: { pie: { name: 'Pie', price: 5 } },
  locations: {},
  activities: {},
  students: { rena: { location: 'cafeteria', hangout: '', greeting: '', gifts: { loved: [], hated: [] } } },
  hangouts: {},
  stars: { 'rena-1': { student: 'rena', name: 'First words', hint: '', scene: 'rena-1' } },
  events: {},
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

  it('narrates changes without their numbers', () => {
    const n = (change: Parameters<typeof narrateChange>[2]) => narrateChange(DATA, INTEL, change);
    expect(n({ kind: 'stat', stat: 'wit', points: 2, rankBefore: 1, rankAfter: 1 })).toBe('You feel a little sharper.');
    expect(n({ kind: 'disposition', student: 'rena', amount: 1, bandBefore: 'neutral', bandAfter: 'warm' })).toBe('Rena seems to like you a little more.');
    expect(n({ kind: 'disposition', student: 'rena', amount: -1, bandBefore: 'warm', bandAfter: 'warm' })).toBe("Rena won't forget this.");
    expect(n({ kind: 'gold', amount: 8 })).toBe('You pocket a few coins.');
    expect(n({ kind: 'gold', amount: -4 })).toBe('You hand over a few coins.');
    expect(n({ kind: 'item', item: 'pie', amount: 1 })).toBe('You got a pie.');
    expect(n({ kind: 'item', item: 'pie', amount: -1 })).toBe('You hand over the pie.');
    expect(n({ kind: 'intel', intel: 'deck:rena' })).toBe("You learned about Rena's deck.");
    expect(n({ kind: 'loseSlots', times: [2, 3] })).toBe('You lose Monday and Tuesday.');
    expect(n({ kind: 'star', star: 'rena-1' })).toBe('★ First words');
    expect(n({ kind: 'history', student: 'rena', event: 'spared' })).toBe("Rena won't forget being spared.");
    expect(n({ kind: 'bond', student: 'rena', amount: 2 })).toBe('You and Rena grow a little closer.');
  });

  it("uses a change's own line instead (a gift's reaction)", () => {
    expect(narrateChange(DATA, INTEL, { kind: 'gold', amount: 8, line: "rena: Here's your pay." })).toBe("rena: Here's your pay.");
  });

  it('says what a meeting comes to', () => {
    expect(meetingLine({ student: 'rena', star: 'rena-1' })).toBe('★ You feel your bond with Rena is about to deepen.');
    expect(meetingLine({ student: 'rena' })).toBe("You don't think your bond with Rena will deepen yet.");
    expect(meetingLine({ student: 'rena', refused: 'cold' })).toBe("Rena doesn't seem to want company right now.");
    expect(meetingLine({ student: 'rena', refused: 'hostile' })).toBe('Rena turns away from you.');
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
