import { describe, expect, it } from 'vitest';
import { ROYALE } from '../../../src/data/royale';
import { INK_STORIES } from '../../../src/assets/manifest';
import { AFTER_FIGHT, bellLines, fightNews, newsOf } from '../../../src/model/royale/narrate';
import { newRun } from '../../../src/model/royale/run';
import { context } from './helpers';

const name = (student: string) => student.toUpperCase();

describe('newsOf', () => {
  it('tells what the dark took and what fights did, as knots of the news story, with who it was', () => {
    expect(newsOf([{ kind: 'moved', to: 'chapel', dark: false }, { kind: 'bell', bell: 1 }])).toEqual([]);
    expect(newsOf([{ kind: 'darkToll', hp: 3 }])).toEqual([{ knot: 'dark_toll' }]);
    expect(newsOf([{ kind: 'beatStudent', student: 'rena', gold: 12, relic: 'iron-tooth' }])).toEqual([{ knot: 'beat_student', them: 'rena' }]);
    expect(AFTER_FIGHT.knot).toBe('after_fight');
  });
});

describe('fightNews', () => {
  it('says who a fight is with, and who struck first', () => {
    const run = newRun(context(), { seed: 1, week: 1, playerHp: 100 });
    expect(fightNews(run, ROYALE)).toBeNull();
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'thief' }, ambush: 'them' };
    expect(fightNews(run, ROYALE)).toEqual({ knot: 'fight_ambushed', them: 'thief' });
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: 'thief' } };
    expect(fightNews(run, ROYALE)).toEqual({ knot: 'fight_student', them: 'thief' });
  });
});

describe('bellLines', () => {
  it('opens with what goes dark first, then each bell says who fell and what goes next', () => {
    const run = newRun(context(), { seed: 1, week: 1, playerHp: 100 });
    expect(bellLines(run.notices[0], run, ROYALE, name)[1]).toMatch(/^At the next bell, the .* goes dark\.$/);
    const lines = bellLines({ bell: 2, fallen: ['mage'], next: 'final' }, run, ROYALE, name);
    expect(lines).toEqual(['The bell tolls (2 of 4). The voice again:', 'Fallen: MAGE.', 'At the next bell, every lamp goes dark but one.']);
  });
});

describe('the news story', () => {
  it('has a knot for every piece of news', () => {
    const source = INK_STORIES[ROYALE.stories.news];
    const knots = ['dark_toll', 'potion', 'beat_fauna', 'beat_student', 'fled', 'ambushed', 'final', 'out', AFTER_FIGHT.knot,
      'fight_fauna', 'fight_student', 'fight_ambushed', 'fight_ambushing'];
    for (const knot of knots) expect(source).toContain(`=== ${knot} ===`);
  });
});
