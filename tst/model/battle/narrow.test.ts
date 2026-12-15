import { describe, expect, it } from 'vitest';
import { Match } from '../../../src/model/battle/match';
import { narrowContent, narrowEnemy } from '../../../src/model/battle/narrow';
import { prepareViewOf } from '../../../src/model/battle/view';
import { MATCH_CONTENT } from '../../../src/data/battle';
import { ENEMIES } from '../../../src/data/enemies';

/** A duel week's training: its owned techniques, 1 passive, its max HP, one round. */
const narrowing = { owned: ['charge', 'parry', 'iron-skin'], maxHp: 70, passives: 1, rounds: 1 };

describe('a narrowed fight', () => {
  it('lists only what the player owns, with their max HP and one passive', () => {
    const content = narrowContent(MATCH_CONTENT, narrowing);
    const match = new Match(content, narrowEnemy(ENEMIES.thief, narrowing), { health: 40 }, () => 0);
    const view = prepareViewOf(match);
    expect(view.choices.map((c) => c.id).sort()).toEqual(['charge', 'parry']);
    expect(view.passives.map((p) => p.id)).toEqual(['iron-skin']);
    expect(match.health).toBe(40);
    expect(match.content.player.health).toBe(70);
    expect(match.content.openingPassives).toBe(1);
  });

  it('ends after the rounds asked for', () => {
    const match = new Match(narrowContent(MATCH_CONTENT, narrowing), narrowEnemy(ENEMIES.knight, narrowing), {}, () => 0);
    const duel = match.startRound()!;
    duel.enemy.health = 0;
    duel.result = 'won';
    match.endRound();
    expect(match.result).toBe('won');
  });

  it('changes nothing without a narrowing', () => {
    expect(narrowContent(MATCH_CONTENT, {})).toEqual(MATCH_CONTENT);
    expect(narrowEnemy(ENEMIES.knight, {})).toBe(ENEMIES.knight);
    expect(narrowEnemy(ENEMIES.knight, { rounds: 9 })).toBe(ENEMIES.knight);
  });
});
