/** The announcement while the enemy is staggered, however long the Stagger lasts. */
import { describe, expect, it } from 'vitest';
import { STAGGER } from '../../../src/data/battle';
import { announcementOf } from '../../../src/model/battle/view';
import { duelWith, run } from './duelFixtures';

describe('the Staggered announcement', () => {
  it('types out as the Stagger begins, one made longer (Pin) too', () => {
    for (const longer of [0, 3000]) {
      const duel = duelWith();
      run(duel, 500);
      duel.enemy.stagger(duel.clock, STAGGER.ms + longer);
      run(duel, 700);
      expect(announcementOf(duel, 40, { name: null, kind: 'attack', revealed: 0 })).toMatchObject({ name: 'Staggered', revealed: 'Staggered'.length });
    }
  });
});
