import { describe, expect, it } from 'vitest';
import { PLAYER } from '../../../src/data/battle';
import { SHELVED_ENEMIES as ENEMIES } from '../../../src/data/enemies';
import { ENEMY_TECHNIQUES } from '../../../src/data/enemies/techniques';
import { patternTimes } from '../../../src/model/battle/enemy';
import { echoed } from '../../../src/model/battle/effects/echo';
import { honed } from '../../../src/model/battle/effects/hone';
import type { EnemyAttackDef, HitDef } from '../../../src/model/battle/types';

/**
 * How long before each hit lands the indicator, running at its plain speed
 * from where the attack aimed (the indicator, as the arcs start out), first
 * gets inside its arc: the window to evade it in. 0 or less: out of reach.
 */
const evadeWindows = (attack: EnemyAttackDef): number[] => {
  const times = attack.hits.length > 1 ? patternTimes(attack, 0, 1) : null;
  return attack.hits.map((hit: HitDef, i) => {
    const landsAt = times ? times.startsAt + times.beats[i] : hit.windupMs;
    const nearEdge = (((hit.offset - hit.width / 2) % 360) + 360) % 360;
    return landsAt - (nearEdge / PLAYER.indicatorSpeed) * 1000;
  });
};

const needleJab = ENEMIES.thief.behavior.rotation.flatMap((rule) => ('attack' in rule && rule.attack.name === 'Needle Jab' ? [rule.attack] : []))[0];

describe("the thief's Needle Jab", () => {
  it('is a hard evade: the indicator gets into it only in its last 0.1s', () => {
    for (const window of evadeWindows(needleJab)) expect(window).toBeCloseTo(100, 0);
  });

  it('stays one, each jab its own, with Sleight of Hand', () => {
    const sleight = ENEMY_TECHNIQUES['sleight-of-hand'].effect;
    if (sleight.kind !== 'hone') throw new Error('Sleight of Hand hones');
    const honed = { ...needleJab, hits: sleight.attacks['Needle Jab'].hits! };
    for (const window of evadeWindows(honed)) expect(window).toBeCloseTo(100, -1);
  });
});

const attackNamed = (name: string): EnemyAttackDef => {
  for (const rule of ENEMIES.thief.behavior.rotation) if ('attack' in rule && rule.attack.name === name) return rule.attack;
  const signature = ENEMY_TECHNIQUES['hundred-cuts'].effect;
  if (signature.kind === 'attack' && signature.attack.name === name) return signature.attack;
  throw new Error(`no attack ${name}`);
};

const sleight = () => {
  const effect = ENEMY_TECHNIQUES['sleight-of-hand'].effect;
  if (effect.kind !== 'hone') throw new Error('Sleight of Hand hones');
  return effect;
};

const shadow = () => {
  const effect = ENEMY_TECHNIQUES['shadow-partner'].effect;
  if (effect.kind !== 'echo') throw new Error('Shadow Partner echoes');
  return effect;
};

/** Degrees between two angles, the short way round. */
const apart = (a: number, b: number) => {
  const d = (((a - b) % 360) + 360) % 360;
  return Math.min(d, 360 - d);
};

describe("the thief's Shadow Partner", () => {
  it('plays her cuts and jabs over, with Sleight of Hand or without, every arc clear of every other', () => {
    for (const name of ['Hundred Cuts', 'Needle Jab']) {
      for (const attack of [attackNamed(name), honed(sleight(), attackNamed(name))]) {
        const hits = echoed(shadow(), attack).hits;
        expect(hits.filter((hit) => hit.shadow)).toHaveLength(attack.hits.length);
        for (const [i, a] of hits.entries()) {
          for (const b of hits.slice(i + 1)) expect(apart(a.offset, b.offset), `${name}: ${a.offset}° and ${b.offset}°`).toBeGreaterThanOrEqual((a.width + b.width) / 2);
        }
      }
    }
  });

  it('leaves her magic alone', () => {
    const hex = attackNamed('Smoke Hex');
    expect(echoed(shadow(), hex)).toBe(hex);
    expect(echoed(shadow(), honed(sleight(), hex)).hits.some((hit) => hit.shadow)).toBe(false);
  });
});
