import { describe, expect, it } from 'vitest';
import { MATCH_CONTENT, OPENING_LOADOUT, PLAYER } from '../../../src/data/battle';
import { ENEMIES } from '../../../src/data/enemies';
import { ENEMY_TECHNIQUES } from '../../../src/data/enemies/techniques';
import { placeBands } from '../../../src/model/battle/effects/bands';
import { honed } from '../../../src/model/battle/effects/hone';
import type { Duel } from '../../../src/model/battle/duel';
import { patternTimes } from '../../../src/model/battle/enemy';
import { Match } from '../../../src/model/battle/match';
import { inAnyArc } from '../../../src/model/battle/zones';
import type { EnemyAttackDef } from '../../../src/model/battle/types';

const MAGE = ENEMIES.mage;

const attackNamed = (name: string): EnemyAttackDef => {
  for (const { moves } of MAGE.behavior.strings) for (const move of moves) if ('name' in move && move.name === name) return move;
  const meteor = ENEMY_TECHNIQUES.meteor.effect;
  if (meteor.kind === 'attack' && meteor.attack.name === name) return meteor.attack;
  throw new Error(`no attack ${name}`);
};

const twincast = () => {
  const { effect } = ENEMY_TECHNIQUES.twincast;
  if (effect.kind !== 'hone') throw new Error('Twincast hones');
  return effect;
};

/** Ms before each hit lands that the indicator, starting at 0° and slowed by wells, gets into its arc for the `pass`th time. */
const reachedFor = (attack: EnemyAttackDef, wells: ReturnType<typeof placeBands>, multiplier: number, pass = 0): number[] => {
  const times = attack.hits.length > 1 ? patternTimes(attack, 0, 1) : null;
  return attack.hits.map((hit, i) => {
    const landsAt = times ? times.startsAt + times.beats[i] : hit.windupMs;
    let ms = 0;
    for (let angle = 0; angle < pass * 360 + hit.offset - hit.width / 2; angle++) ms += 1000 / (PLAYER.indicatorSpeed * (inAnyArc(angle % 360, wells) ? multiplier : 1));
    return landsAt - ms;
  });
};

/** The least of that, over many placings of a technique's wells. */
const worst = (attack: EnemyAttackDef, wellId: string, pass = 0): number => {
  const { effect } = ENEMY_TECHNIQUES[wellId];
  if (effect.kind !== 'well') throw new Error(`${wellId} lays wells`);
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let least = Infinity;
  for (let n = 0; n < 500; n++) least = Math.min(least, ...reachedFor(attack, placeBands(random, effect.bands, effect.width), effect.multiplier, pass));
  return least;
};

describe("the mage's casts, wherever her wells lie", () => {
  it('take at least two full turns of the indicator to land, slowed by every well', () => {
    const casts = [attackNamed('Arcane Bolt'), attackNamed('Reweave'), attackNamed('Meteor'), honed(twincast(), attackNamed('Arcane Bolt'))];
    for (const cast of casts) {
      // an arc right where the indicator starts: reached a second time two turns on
      const atStart = { ...cast, hits: cast.hits.map((hit) => ({ ...hit, offset: hit.width / 2 })) };
      for (const wells of ['gravity-well', 'gravity-field']) expect(worst(atStart, wells, 2), `${cast.name}, ${wells}`).toBeGreaterThan(0);
    }
  });

  it('leave time to strike an Arcane Bolt, each of them with Twincast', () => {
    expect(worst(attackNamed('Arcane Bolt'), 'gravity-well')).toBeGreaterThan(300);
    expect(worst(attackNamed('Arcane Bolt'), 'gravity-field')).toBeGreaterThan(300);
    const twice = honed(twincast(), attackNamed('Arcane Bolt'));
    expect(twice.hits).toHaveLength(2);
    expect(worst(twice, 'gravity-field')).toBeGreaterThan(300);
  });

  it('bring the indicator round to Meteor twice before it lands', () => {
    expect(worst(attackNamed('Meteor'), 'gravity-well', 1)).toBeGreaterThan(100);
    expect(worst(attackNamed('Meteor'), 'gravity-field', 1)).toBeGreaterThan(100);
  });
});

describe("the mage's Frost Needle", () => {
  it('is a hard evade: the indicator gets into it only in its last 0.1s', () => {
    expect(reachedFor(attackNamed('Frost Needle'), [], 1)[0]).toBeCloseTo(100, 0);
  });
});

describe('the mage through her HP bars', () => {
  const start = (bar: number): { match: Match; duel: Duel } => {
    const match = new Match(MATCH_CONTENT, MAGE, OPENING_LOADOUT, {}, () => 0);
    let duel = match.startRound()!;
    for (let b = 1; b < bar; b++) {
      duel.result = 'won';
      match.endRound();
      duel = match.startRound()!;
    }
    return { match, duel };
  };
  /** The names of the next things she does, nothing stopping her. */
  const plays = (duel: Duel, count: number, change: (names: string[]) => unknown = () => {}): string[] => {
    const names: string[] = [];
    while (names.length < count) {
      duel.health = PLAYER.health;
      for (const e of duel.tick(50)) {
        if (e.kind !== 'announce') continue;
        names.push(e.attack.name);
        change(names);
      }
    }
    return names;
  };

  it('has two wells, then three, and Arcane Ward in place of Twincast', () => {
    expect([1, 2, 3].map((bar) => start(bar).duel.enemy.built)).toEqual([2, 3, 3]);
    expect(start(2).match.enemyLoadout).toContain('twincast');
    expect(start(3).match.enemyLoadout).toContain('arcane-ward');
    expect(start(3).match.enemyLoadout).not.toContain('twincast');
  });

  it('never opens with Meteor, and does two other strings between Meteors at the least', () => {
    const names = plays(start(1).duel, 7);
    expect(names).toEqual(['Frost Needle', 'Arcane Bolt', 'Meteor', 'Frost Needle', 'Arcane Bolt', 'Frost Needle', 'Arcane Bolt']);
  });

  it('reweaves a broken well one full string later, at the soonest', () => {
    const { duel } = start(1);
    const breakOne = () => duel.enemy.sunder(duel.enemy.techniques.find((t) => t.arcs.length > 0)!.arcs[0].angle);
    // broken on the first move of her first string: that one, another whole, then it
    expect(plays(duel, 4, (done) => done.length === 1 && breakOne())).toEqual(['Frost Needle', 'Arcane Bolt', 'Meteor', 'Reweave']);
    expect(duel.enemy.built).toBe(1);
    while (duel.enemy.built < 2) duel.tick(50);
    expect(duel.enemy.built).toBe(2);
  });
});
