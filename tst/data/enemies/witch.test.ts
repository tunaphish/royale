import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../../src/data/battle';
import { SHELVED_ENEMIES as ENEMIES } from '../../../src/data/enemies';
import { ENEMY_TECHNIQUES } from '../../../src/data/enemies/techniques';
import type { EnemyAttackDef } from '../../../src/model/battle/types';

const witch = ENEMIES.witch;

const attackNamed = (name: string): EnemyAttackDef => {
  for (const rule of witch.behavior.rotation) if ('attack' in rule && rule.attack.name === name) return rule.attack;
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

  it('Evil Eye is a small cast, struck as the indicator passes through it before it lands', () => {
    const eye = attackNamed('Evil Eye');
    expect(eye.cast).toBe(true);
    const [into, out] = pass(eye);
    expect(into).toBeCloseTo(800, 0);
    expect(out).toBeLessThan(eye.hits[0].windupMs);
  });

  it('opens with Hexed Touch and Pinprick cursing; Evil Eye curses from round 2, Wisp from round 3', () => {
    expect(witch.techniques).toEqual(['hexed-touch', 'leaden']);
    expect(witch.behavior.picks.rounds).toEqual({ 2: { add: 'sealed' }, 3: { add: 'jinx' } });
    const cursesOn = (id: string) => {
      const effect = ENEMY_TECHNIQUES[id].effect;
      if (effect.kind !== 'curse') throw new Error(`${id} curses`);
      return effect.attacks;
    };
    expect(cursesOn('leaden')).toEqual(['Pinprick']);
    expect(cursesOn('sealed')).toEqual(['Evil Eye']);
    expect(cursesOn('jinx')).toEqual(['Wisp']);
  });
});
