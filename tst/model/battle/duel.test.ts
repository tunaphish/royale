/** The player's side of an HP bar (`duel.ts`): stances and their bars, taps and holds, casts, Magic, Stagger. The enemy's side is `enemy.test.ts`. */
import { describe, expect, it, vi } from 'vitest';

// these tests are timed against a half-second announcement, whatever the game's is
vi.mock('../../../src/data/battle', async (importOriginal) => ({ ...(await importOriginal<object>()), ANNOUNCE_MS: 500 }));
import { PLAYER, STAGGER } from '../../../src/data/battle';
import { Duel, type PlayerTechnique } from '../../../src/model/battle/duel';
import type { EnemyAttackDef } from '../../../src/model/battle/types';
import {
  CHARGE, EVADE, BLOCK, ATTACK, MAGIC, DEATHBLOW, SPRINT, BUFF, LOADOUT,
  attack, enemy, technique, rules, duelWith, run, pick, press, release, tap, magicAt, kinds, announced, RESTING, POKE_EDGE, TEST_PLAYER } from './duelFixtures';

/** A Technique up, as Buff puts one. */
const BUFFED: PlayerTechnique = { name: 'Buff', stance: 1, slot: 3, effect: { kind: 'damage', multiplier: 1.5 } };
/** Plate on the zone at 45° alone: one thing built on the ring. */
const ONE_PLATE = technique({ kind: 'plate', sets: [[0]], heavyFrom: 20, takes: 0.5 }, 'Plate');
/** The enemy's Magic: a cast that hurts, at 0°, landing 1s after it's on the ring (2.5s in). */
const flare = (change: (a: EnemyAttackDef) => void = () => {}) => attack('Flare', 12, (a) => {
  a.cast = true;
  change(a);
});
const flaring = () => enemy((def) => (def.behavior.rotation = [{ attack: flare() }]));

describe('stances', () => {
  it('start an HP bar with the first stance at its opening bars, the others empty, and refill, the active one at its rate, the others twice as fast', () => {
    const fresh = new Duel(rules(), {}, () => 0);
    expect(fresh.stances.map((s) => s.atb.value)).toEqual([TEST_PLAYER.atb.opening, 0, 0]);
    const duel = duelWith({ empty: true });
    run(duel, 1400);
    expect(duel.stances[0].atb.value).toBeCloseTo(1400 / TEST_PLAYER.atb.refillMs, 5);
    expect(duel.stances[1].atb.value).toBeCloseTo((1400 * TEST_PLAYER.atb.inactiveRate) / TEST_PLAYER.atb.refillMs, 5);
  });

  it('switch for free, at once; only the active stance is in the hands', () => {
    const duel = duelWith();
    expect(duel.switchStance(1)).toEqual([{ kind: 'switch', stance: 1 }]);
    expect(duel.active).toBe(1);
    expect(duel.stances[1].atb.value).toBe(3);
    // slot 1 of stance 2 is Deathblow, not Evade
    expect(kinds(duel.pressSlot(1, RESTING))).toEqual(['ready']);
    expect(duel.switchStance(1)).toEqual([]);
  });

  it('an empty slot does nothing', () => {
    const duel = duelWith({ actions: [EVADE] });
    expect(duel.pressSlot(0, RESTING)).toEqual([]);
  });

  describe('exhausted', () => {
    it('overspending a stance exhausts it: its slots do nothing until it refills to empty; the others still work', () => {
      const duel = duelWith();
      duel.stances[0].atb.value = 0.2;
      expect(kinds(tap(duel, 90))).toEqual(['exhausted', 'miss']);
      expect(duel.stanceView(0).exhausted).toBe(true);
      expect(tap(duel, 90)).toEqual([{ kind: 'locked', stance: 0 }]);
      expect(duel.slotView(0, EVADE.slot).ready).toBe(false);
      pick(duel, DEATHBLOW);
      expect(kinds(press(duel, RESTING))).toEqual(['ready']);
      // back to empty after 0.8 bars' refill
      duel.switchStance(0);
      run(duel, 0.81 * TEST_PLAYER.atb.refillMs);
      expect(duel.stanceView(0).exhausted).toBe(false);
    });

    it('while any stance is exhausted, blows that hurt do double', () => {
      const duel = duelWith();
      duel.stances[2].atb.value = -3;
      expect(run(duel, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 10 * PLAYER.exhaustedTakes });
    });
  });
});

describe('taps and holds', () => {
  it('Attack strikes the zone under it, for a bar, as soon as it goes down', () => {
    const duel = duelWith();
    pick(duel, ATTACK);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4 });
    expect(duel.stances[0].atb.value).toBe(2);
    expect(kinds(press(duel, 90))).toEqual(['miss']);
  });

  it('Evade inside an arc dodges it, for a bar; outside one, a miss, paid for too', () => {
    const duel = duelWith();
    run(duel, 1600);
    pick(duel, EVADE);
    expect(kinds(press(duel, 90))).toEqual(['miss']);
    expect(press(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'evade', crit: false });
    expect(duel.stances[0].atb.value).toBe(1);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('Block is free to raise, stops blows whole while held, and pays by their damage and as it drains', () => {
    const duel = duelWith();
    run(duel, 2000);
    pick(duel, BLOCK);
    expect(kinds(press(duel, RESTING))).toEqual(['block']);
    expect(duel.blocking).toBe(true);
    expect(run(duel, 600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 0, blocked: true });
    expect(duel.health).toBe(PLAYER.health);
    const value = duel.stances[0].atb.value;
    expect(value).toBeLessThan(3 - 10 * PLAYER.block.atbPerDamage);
    expect(value).toBeGreaterThan(3 - 10 * PLAYER.block.atbPerDamage - 0.6);
    expect(kinds(release(duel, RESTING))).toEqual(['hold-end']);
    expect(duel.blocking).toBe(false);
  });

  it('a charge builds while held, pays when let go, and lands heavy there', () => {
    const duel = duelWith();
    pick(duel, CHARGE);
    expect(kinds(press(duel, RESTING))).toEqual(['charge']);
    run(duel, 1300);
    expect(duel.charge).toBe(1);
    const events = release(duel, RESTING);
    expect(events.find((e) => e.kind === 'strike')).toMatchObject({ damage: 30, charged: true });
  });

  it('switching stance ends a hold: a charge goes off where the indicator is', () => {
    const duel = duelWith();
    pick(duel, CHARGE);
    press(duel, RESTING);
    run(duel, 600);
    duel.indicator = RESTING;
    const events = duel.switchStance(1);
    expect(kinds(events)).toEqual(['strike', 'switch']);
    expect(duel.hold).toBeNull();
  });

  it('Deathblow: a tap readies it, slowing the indicator; the next strikes, landing only on a crit band', () => {
    const duel = duelWith();
    pick(duel, DEATHBLOW);
    expect(kinds(press(duel, 135))).toEqual(['ready']);
    expect(duel.indicatorSpeed).toBe(80);
    expect(duel.slotView(1, DEATHBLOW.slot).readied).toBe(true);
    expect(press(duel, 135)[0]).toMatchObject({ kind: 'strike', crit: true, damage: 28 });
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    press(duel, RESTING);
    expect(kinds(press(duel, RESTING))).toEqual(['miss']);
    expect(duel.stances[1].atb.value).toBe(1);
  });

  it('a sprint speeds the indicator up while held', () => {
    const duel = duelWith();
    pick(duel, SPRINT);
    expect(kinds(press(duel, 0))).toEqual(['sprint']);
    expect(duel.indicatorSpeed).toBe(300);
    release(duel, 0);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });
});

describe('casts', () => {
  it('channel in their slot, paid as they start, the stance still refilling and its other slots free', () => {
    const duel = duelWith();
    duel.stances[1].atb.value = 2.5;
    pick(duel, MAGIC);
    expect(kinds(press(duel, RESTING))).toEqual(['cast']);
    expect(duel.stanceView(1)).toMatchObject({ value: 1.5, channelling: true });
    duel.stances[1].atb.value = 1.5;
    // pressing the channelling slot again does nothing
    expect(press(duel, RESTING)).toEqual([]);
    run(duel, 500);
    expect(duel.stances[1].atb.value).toBeGreaterThan(1.5);
    expect(duel.slotView(1, MAGIC.slot).channelling).toBeCloseTo(0.5, 5);
    duel.stances[1].atb.value = 3;
    // another slot of the same stance works while it channels
    pick(duel, BUFF);
    expect(kinds(press(duel, RESTING))).toEqual(['cast']);
    expect(duel.casts).toHaveLength(2);
  });

  it('Magic waits once cast, and fires where the indicator is on the next tap, freeing the stance', () => {
    const duel = duelWith();
    pick(duel, MAGIC);
    press(duel, RESTING);
    expect(kinds(run(duel, 1000))).toContain('cast-ready');
    expect(duel.slotView(1, MAGIC.slot).cast).toBe(true);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'magic', damage: 8 });
    expect(duel.stanceView(1).channelling).toBe(false);
  });

  it('while one stance channels, the others are free to use', () => {
    const duel = duelWith();
    pick(duel, MAGIC);
    press(duel, RESTING);
    run(duel, 1600);
    pick(duel, EVADE);
    expect(kinds(press(duel, POKE_EDGE))).toEqual(['evade']);
  });

  it('every blow that reaches the player counts toward every cast, blocked or not; at the threshold they break, their bars gone', () => {
    const foe = enemy((def) => (def.behavior.rotation = [{ attack: attack('Poke', 12) }]));
    const duel = duelWith({ foe, actions: [...LOADOUT, { ...MAGIC, stance: 2 }] });
    pick(duel, MAGIC);
    press(duel, RESTING);
    duel.switchStance(2);
    duel.pressSlot(MAGIC.slot, RESTING);
    run(duel, 2000);
    pick(duel, BLOCK);
    press(duel, RESTING);
    const events = run(duel, 600);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true });
    expect(events.filter((e) => e.kind === 'fizzle').map((e) => e.kind === 'fizzle' && e.stance)).toEqual([1, 2]);
    expect(duel.casts).toEqual([]);
  });

  it('under its threshold a cast holds; an evaded blow counts for nothing', () => {
    const duel = duelWith();
    pick(duel, MAGIC);
    press(duel, RESTING);
    run(duel, 2600);
    expect(duel.castIn(1, MAGIC.slot)).toMatchObject({ taken: 10, ready: true });
    const evaded = duelWith({ foe: enemy((def) => (def.behavior.rotation = [{ attack: attack('Poke', 12) }])) });
    pick(evaded, MAGIC);
    press(evaded, RESTING);
    run(evaded, 1600);
    pick(evaded, EVADE);
    press(evaded, POKE_EDGE);
    expect(kinds(run(evaded, 1000))).not.toContain('fizzle');
  });

  it('a Technique goes up once channelled, freeing its stance, and stays: Buff makes every blow stronger', () => {
    const duel = duelWith();
    pick(duel, BUFF);
    expect(kinds(press(duel, RESTING))).toEqual(['cast']);
    expect(duel.stances[1].atb.value).toBe(1);
    expect(run(duel, 1050).find((e) => e.kind === 'technique')).toMatchObject({ name: 'Buff', stance: 1, slot: 3 });
    expect(duel.stanceView(1).channelling).toBe(false);
    expect(duel.techniques).toHaveLength(1);
    expect(duel.slotView(1, BUFF.slot).up).toBe(1);
    pick(duel, ATTACK);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 6 });
  });
});

describe("the enemy's Magic", () => {
  it("can't be evaded or blocked: it hurts and disables the player's oldest Technique", () => {
    const second: PlayerTechnique = { ...BUFFED, name: 'Second' };
    const duel = duelWith({ foe: flaring(), setup: { techniques: [BUFFED, second] } });
    run(duel, 1600);
    pick(duel, EVADE);
    expect(kinds(press(duel, 0))).toEqual(['miss']);
    pick(duel, BLOCK);
    press(duel, 0);
    const events = run(duel, 1000);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ damage: 12, blocked: false });
    expect(events.find((e) => e.kind === 'disable')).toMatchObject({ name: 'Buff' });
    expect(duel.techniques.map((t) => t.name)).toEqual(['Second']);
  });

  it('can be interrupted, by blows on its arc reaching its threshold', () => {
    const duel = duelWith({ foe: flaring(), setup: { techniques: [BUFFED] } });
    run(duel, 1600);
    pick(duel, ATTACK);
    // Buffed: 6 a blow, two to its 12
    expect(tap(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'cast-hit', taken: 6 });
    expect(kinds(tap(duel, POKE_EDGE))).toEqual(['interrupt', 'strike']);
    expect(kinds(run(duel, 1000))).not.toContain('disable');
    expect(duel.techniques).toHaveLength(1);
  });

  it('is cast only while the player has a Technique up', () => {
    const foe = () => enemy((def) => (def.behavior.rotation = [{ attack: flare(), when: { playerTechniques: true } }, { attack: attack('Poke') }]));
    expect(announced(run(duelWith({ foe: foe() }), 1100))).toEqual(['Poke']);
    expect(announced(run(duelWith({ foe: foe(), setup: { techniques: [BUFFED] } }), 1100))).toEqual(['Flare']);
  });
});

describe('Magic', () => {
  it('breaks what the enemy built where it lands, and hurts past it', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'plate', sets: [[0, 1]], heavyFrom: 20, takes: 0.5 })] });
    const events = magicAt(duel, 45);
    expect(events[0]).toMatchObject({ kind: 'magic', damage: 8, arcs: [{ angle: 45, width: 22 }] });
    expect(duel.enemy.health).toBe(92);
    expect(duel.enemy.built).toBe(1);
    expect(duel.enemy.staggered).toBe(false);
  });

  it('never misses: off every zone it still hurts', () => {
    const duel = duelWith();
    expect(magicAt(duel, 90)[0]).toMatchObject({ kind: 'magic', damage: 8 });
    expect(duel.enemy.health).toBe(92);
  });

  it('on a cast, counts toward its threshold', () => {
    const duel = duelWith({ foe: flaring() });
    run(duel, 1600);
    expect(kinds(magicAt(duel, POKE_EDGE))).toEqual(['cast-hit', 'magic']);
  });

  it('can win the HP bar', () => {
    const duel = duelWith();
    duel.enemy.health = 5;
    expect(kinds(magicAt(duel, 90))).toEqual(['magic', 'end']);
    expect(duel.result).toBe('won');
  });
});

describe('Stagger', () => {
  it('comes when the last thing the enemy built breaks: it stops, its hits gone, and takes double', () => {
    const duel = duelWith({ techniques: [ONE_PLATE] });
    run(duel, 1600);
    expect(duel.hits).toHaveLength(1);
    const events = magicAt(duel, 45);
    expect(events.find((e) => e.kind === 'stagger')).toMatchObject({ ms: STAGGER.ms });
    expect(duel.enemy.staggered).toBe(true);
    expect(duel.hits).toEqual([]);
    expect(kinds(run(duel, 2000))).not.toContain('announce');
    pick(duel, ATTACK);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4 * STAGGER.takes, staggered: true });
  });

  it('ends after its time: the enemy builds it all again and acts', () => {
    const duel = duelWith({ techniques: [ONE_PLATE] });
    magicAt(duel, 45);
    expect(duel.enemy.built).toBe(0);
    expect(kinds(run(duel, STAGGER.ms + 50))).toContain('stagger-end');
    expect(duel.enemy.staggered).toBe(false);
    expect(duel.enemy.built).toBe(1);
    expect(announced(run(duel, 1100))).toEqual(['Poke']);
  });

  it("lasts the enemy's own time, if it has one", () => {
    const duel = duelWith({ foe: enemy((def) => (def.staggerMs = 2000)), techniques: [ONE_PLATE] });
    expect(magicAt(duel, 45).find((e) => e.kind === 'stagger')).toMatchObject({ ms: 2000 });
  });

  it('never comes to an enemy with nothing built', () => {
    const duel = duelWith();
    expect(kinds(magicAt(duel, 45))).toEqual(['magic']);
    expect(duel.enemy.staggered).toBe(false);
  });
});

describe('the end of an HP bar', () => {
  it('is won when the enemy is down', () => {
    const duel = duelWith();
    duel.enemy.health = 4;
    pick(duel, ATTACK);
    expect(kinds(press(duel, RESTING))).toEqual(['strike', 'end']);
    expect(duel.result).toBe('won');
  });

  it('is lost when a blow takes the last HP', () => {
    const duel = duelWith({ setup: { health: 5 } });
    expect(kinds(run(duel, 2600))).toContain('end');
    expect(duel.result).toBe('lost');
  });

  it('is fled, and nothing is under way after', () => {
    const duel = duelWith();
    pick(duel, MAGIC);
    press(duel, RESTING);
    expect(duel.flee()).toEqual([{ kind: 'end', result: 'fled' }]);
    expect(duel.casts).toEqual([]);
    expect(duel.tick(50)).toEqual([]);
  });
});

describe('what the view asks', () => {
  it("says how each slot looks: ready, its cost, short of it, a stance's bar", () => {
    const duel = duelWith();
    duel.stances[1].atb.value = 1.5;
    expect(duel.slotView(1, BUFF.slot)).toMatchObject({ ready: true, cost: 2, short: true });
    expect(duel.slotView(1, MAGIC.slot)).toMatchObject({ ready: true, cost: 1, short: false });
    expect(duel.stanceView(1)).toEqual({ value: 1.5, bars: 3, exhausted: false, channelling: false });
  });
});
