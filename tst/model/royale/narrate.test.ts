import { describe, expect, it } from 'vitest';
import { ROYALE } from '../../../src/data/royale';
import { bellLines, narrate } from '../../../src/model/royale/narrate';
import { newRun } from '../../../src/model/royale/run';
import { context } from './helpers';

const name = (student: string) => student.toUpperCase();

describe('narrate', () => {
  it('says where the player went, what the dark took, and what fights did', () => {
    expect(narrate([{ kind: 'moved', to: 'chapel', dark: false }], ROYALE, name)).toEqual(['You make your way to the chapel.']);
    expect(narrate([{ kind: 'darkToll', hp: 3 }], ROYALE, name)).toEqual(['The dark gnaws at you: −3 HP.']);
    expect(narrate([{ kind: 'beatStudent', student: 'rena', gold: 12, relic: 'iron-tooth' }], ROYALE, name))
      .toEqual(['RENA is out. You take 12g.', 'You take the Iron Tooth.']);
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
