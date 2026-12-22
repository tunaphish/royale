import { describe, expect, it } from 'vitest';
import { MATCH_CONTENT, OPENING_LOADOUT, PLAYER } from '../../../src/data/battle';
import { ENEMIES } from '../../../src/data/enemies';
import { Match } from '../../../src/model/battle/match';
import type { EnemyAttackDef } from '../../../src/model/battle/types';

const witch = ENEMIES.witch;

const attackNamed = (name: string): EnemyAttackDef => {
  for (const { moves } of witch.behavior.strings) for (const move of moves) if ('name' in move && move.name === name) return move;
  throw new Error(`no attack ${name}`);
};

/** When the indicator, at its plain speed from where the attack aimed, is inside the hit's arc: [in, out], ms from the arc appearing. */
const pass = (attack: EnemyAttackDef): [number, number] => {
  const hit = attack.hits[0];
  const ms = (angle: number) => (angle / PLAYER.indicatorSpeed) * 1000;
  return [ms(hit.offset - hit.width / 2), ms(hit.offset + hit.width / 2)];
};

describe('the witch', () => {
  it('Pinprick is a late evade: the indicator gets in only in its last 0.1s', () => {
    const pinprick = attackNamed('Pinprick');
    expect(pinprick.hits[0].windupMs - pass(pinprick)[0]).toBeCloseTo(100, 0);
  });

  it('Wisp is an early evade: one pass through it, gone a lap before it lands', () => {
    const wisp = attackNamed('Wisp');
    const [into, out] = pass(wisp);
    expect(into).toBeCloseTo(500, 0);
    expect(out).toBeLessThan(wisp.hits[0].windupMs);
    // the next pass comes after it has landed
    expect(into + (360 / PLAYER.indicatorSpeed) * 1000).toBeGreaterThan(wisp.hits[0].windupMs);
  });

  it('Evil Eye is a cast, struck as the indicator passes through it before it lands', () => {
    const eye = attackNamed('Evil Eye');
    expect(eye.cast).toBe(true);
    const [into, out] = pass(eye);
    expect(into).toBeGreaterThan(600);
    expect(eye.hits[0].windupMs - out).toBeGreaterThan(500);
  });

  it('has two curses up, then three, and Hexed Touch for her third HP bar', () => {
    const match = new Match(MATCH_CONTENT, witch, OPENING_LOADOUT, {}, () => 0.5);
    const curses: number[] = [];
    for (let bar = 1; bar <= 3; bar++) {
      const duel = match.startRound()!;
      curses.push(duel.enemy.built);
      duel.result = 'won';
      match.endRound();
    }
    expect(curses).toEqual([2, 3, 3]);
    expect(match.enemyLoadout).toEqual(['leaden', 'jinx', 'muddle', 'hexed-touch']);
  });
});
