import { describe, expect, it } from 'vitest';
import { Match } from '../../../src/model/battle/match';
import { narrowContent, narrowEnemy } from '../../../src/model/battle/narrow';
import { MATCH_CONTENT, OPENING_LOADOUT } from '../../../src/data/battle';
import { ENEMIES } from '../../../src/data/enemies';

/** A duel week's training: its max HP, one HP bar. */
const narrowing = { maxHp: 70, rounds: 1 };

describe('a narrowed fight', () => {
  it("plays to the player's max HP", () => {
    const content = narrowContent(MATCH_CONTENT, narrowing);
    const match = new Match(content, narrowEnemy(ENEMIES.knight, narrowing), OPENING_LOADOUT, { health: 40 }, () => 0);
    expect(match.health).toBe(40);
    expect(match.content.player.health).toBe(70);
  });

  it('ends after the HP bars asked for', () => {
    const match = new Match(narrowContent(MATCH_CONTENT, narrowing), narrowEnemy(ENEMIES.knight, narrowing), OPENING_LOADOUT, {}, () => 0);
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
