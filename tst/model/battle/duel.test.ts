/** The player's side of an HP bar (`duel.ts`): stances and their bars, taps and holds, casts, Magic, Stagger. The enemy's side is `enemy.test.ts`. */
import { describe, expect, it, vi } from 'vitest';

// these tests are timed against a half-second announcement, whatever the game's is
vi.mock('../../../src/data/battle', async (importOriginal) => ({ ...(await importOriginal<object>()), ANNOUNCE_MS: 500 }));
import { PLAYER, STAGGER } from '../../../src/data/battle';
import { Duel, type PlayerTechnique } from '../../../src/model/battle/duel';
import type { EnemyAttackDef, PlacedAction, StanceDef } from '../../../src/model/battle/types';
import {
  CHARGE, EVADE, BLOCK, ATTACK, MAGIC, DEATHBLOW, SPRINT, BUFF,
  attack, enemy, technique, rules, duelWith, run, pick, press, release, tap, magicAt, kinds, announced, RESTING, POKE_EDGE, POKE_CRIT, TEST_PLAYER, fill, type Fixture } from './duelFixtures';

/** A Technique up, as Buff puts one. */
const BUFFED: PlayerTechnique = { name: 'Buff', stance: 1, slot: 3, effect: { kind: 'damage', multiplier: 1.5 } };
/** Plate on the zone at 45° alone: one thing built on the ring. */
const ONE_PLATE = technique({ kind: 'plate', sets: [[0]], heavyFrom: 20, takes: 0.5 }, 'Plate');
/** The enemy's Magic: a cast that hurts, at 0°, landing 1s after it's on the ring (2.5s in). */
const flare = (change: (a: EnemyAttackDef) => void = () => {}) => attack('Flare', 12, (a) => {
  a.cast = true;
  change(a);
});
const flaring = () => enemy((def) => (def.behavior.strings = [{ moves: [flare()] }]));

describe('stances', () => {
  it('start an HP bar with every stance at its opening bars, and refill, the active one at its rate, the others twice as fast', () => {
    const fresh = new Duel(rules(), {}, () => 0);
    expect(fresh.stances.map((s) => s.atb.value)).toEqual(Array(3).fill(TEST_PLAYER.atb.opening));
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

  it('Block is free to raise, takes a flat amount off every blow while held (all of a light one), and drains', () => {
    const through = (damage: number) => {
      const duel = duelWith({ foe: enemy((def) => (def.behavior.strings = [{ moves: [attack('Poke', damage)] }])) });
      run(duel, 2000);
      pick(duel, BLOCK);
      expect(kinds(press(duel, RESTING))).toEqual(['block']);
      expect(duel.blocking).toBe(true);
      const hurt = run(duel, 600).find((e) => e.kind === 'hurt');
      // the drain is all it costs, however hard the blow
      expect(duel.stances[0].atb.value).toBeGreaterThan(2.3);
      expect(kinds(release(duel, RESTING))).toEqual(['hold-end']);
      expect(duel.blocking).toBe(false);
      return hurt;
    };
    const { reduction } = PLAYER.block;
    expect(through(reduction)).toMatchObject({ damage: 0, blocked: true });
    expect(through(reduction + 9)).toMatchObject({ damage: 9, blocked: true });
  });

  it('a blow due while a press is still being told from a swipe waits a moment, so an evade in time counts', () => {
    const duel = duelWith();
    run(duel, 2450);
    duel.awaitingPress = true;
    expect(kinds(run(duel, 100))).not.toContain('hurt');
    pick(duel, EVADE);
    expect(kinds(press(duel, POKE_EDGE))).toEqual(['evade']);
    const late = duelWith();
    run(late, 2450);
    late.awaitingPress = true;
    expect(kinds(run(late, 250))).toContain('hurt');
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

  it('several channel at once in a stance; switching stance loses them all, Magic waiting to be fired too', () => {
    const duel = duelWith();
    pick(duel, MAGIC);
    press(duel, RESTING);
    run(duel, 1050);
    duel.stances[1].atb.value = 3;
    pick(duel, BUFF);
    press(duel, RESTING);
    expect(duel.castIn(1, MAGIC.slot)?.ready).toBe(true);
    const bars = duel.stances[1].atb.value;
    expect(duel.switchStance(0)).toEqual([
      { kind: 'fizzle', stance: 1, slot: MAGIC.slot },
      { kind: 'fizzle', stance: 1, slot: BUFF.slot },
      { kind: 'switch', stance: 0 },
    ]);
    expect(duel.casts).toEqual([]);
    // their bars aren't given back
    expect(duel.stances[1].atb.value).toBe(bars);
  });

  it('what gets through to the player counts toward every cast; at the threshold they break, their bars gone', () => {
    const casting = (damage: number, block: boolean) => {
      const foe = enemy((def) => (def.behavior.strings = [{ moves: [attack('Poke', damage)] }]));
      const duel = duelWith({ foe, actions: [MAGIC, BUFF, { ...BLOCK, stance: 1, slot: 2 }] });
      duel.switchStance(1);
      run(duel, 2000);
      duel.pressSlot(MAGIC.slot, RESTING);
      duel.pressSlot(BUFF.slot, RESTING);
      duel.stances[1].atb.value = 3;
      if (block) duel.pressSlot(2, RESTING);
      const fizzled = run(duel, 600).flatMap((e) => (e.kind === 'fizzle' ? [e.slot] : []));
      return { fizzled, taken: duel.casts.map((c) => c.taken) };
    };
    const { castThreshold: threshold, block: { reduction } } = TEST_PLAYER;
    expect(casting(threshold, false)).toEqual({ fizzled: [MAGIC.slot, BUFF.slot], taken: [] });
    // blocked, only the spillover counts: none of a light blow, the rest of a big one
    expect(casting(reduction, true)).toEqual({ fizzled: [], taken: [0, 0] });
    expect(casting(threshold, true)).toEqual({ fizzled: [], taken: [threshold - reduction, threshold - reduction] });
    expect(casting(threshold + reduction, true)).toEqual({ fizzled: [MAGIC.slot, BUFF.slot], taken: [] });
  });

  it('Haste refills every stance faster while it is up', () => {
    const haste: PlayerTechnique = { name: 'Haste', stance: 0, slot: 1, effect: { kind: 'haste', multiplier: 1.5 } };
    const duel = duelWith({ empty: true, setup: { techniques: [haste] } });
    run(duel, 1400);
    expect(duel.stances[0].atb.value).toBeCloseTo((1400 * 1.5) / TEST_PLAYER.atb.refillMs, 5);
    expect(duel.stances[1].atb.value).toBeCloseTo((1400 * 1.5 * TEST_PLAYER.atb.inactiveRate) / TEST_PLAYER.atb.refillMs, 5);
  });

  it('under its threshold a cast holds; an evaded blow counts for nothing', () => {
    const duel = duelWith();
    pick(duel, MAGIC);
    press(duel, RESTING);
    run(duel, 2600);
    expect(duel.castIn(1, MAGIC.slot)).toMatchObject({ taken: 10, ready: true });
    const evaded = duelWith({ foe: enemy((def) => (def.behavior.strings = [{ moves: [attack('Poke', 12)] }])) });
    pick(evaded, MAGIC);
    press(evaded, RESTING);
    run(evaded, 1600);
    pick(evaded, EVADE);
    press(evaded, POKE_EDGE);
    expect(kinds(run(evaded, 1000))).not.toContain('fizzle');
  });

  it("a Technique that's up, or on its way, can't be cast again from any slot; once it's taken, it can", () => {
    const duel = duelWith({ actions: [BUFF, { ...BUFF, slot: 0 }], setup: { techniques: [BUFFED] } });
    duel.switchStance(1);
    for (const slot of [BUFF.slot, 0]) {
      expect(duel.slotView(1, slot)).toMatchObject({ up: true, ready: false });
      expect(duel.pressSlot(slot, RESTING)).toEqual([]);
    }
    expect(duel.stances[1].atb.value).toBe(3);
    duel.techniques = [];
    expect(kinds(duel.pressSlot(0, RESTING))).toEqual(['cast']);
    expect(duel.slotView(1, BUFF.slot)).toMatchObject({ up: false, ready: false });
    expect(duel.pressSlot(BUFF.slot, RESTING)).toEqual([]);
  });

  it('a Technique goes up once channelled, freeing its stance, and stays: Buff makes every blow stronger', () => {
    const duel = duelWith();
    pick(duel, BUFF);
    expect(kinds(press(duel, RESTING))).toEqual(['cast']);
    expect(duel.stances[1].atb.value).toBe(1);
    expect(run(duel, 1050).find((e) => e.kind === 'technique')).toMatchObject({ name: 'Buff', stance: 1, slot: 3 });
    expect(duel.stanceView(1).channelling).toBe(false);
    expect(duel.techniques).toHaveLength(1);
    expect(duel.slotView(1, BUFF.slot).up).toBe(true);
    pick(duel, ATTACK);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 6 });
  });
});

describe("the enemy's Magic", () => {
  it("can't be evaded; blocked, what gets through hurts, counts toward the player's casts, and disables their oldest Technique", () => {
    const second: PlayerTechnique = { ...BUFFED, name: 'Second' };
    const duel = duelWith({ foe: flaring(), actions: [EVADE, BLOCK, { ...MAGIC, stance: 0, slot: 0 }], setup: { techniques: [BUFFED, second] } });
    run(duel, 1600);
    pick(duel, EVADE);
    expect(kinds(press(duel, 0))).toEqual(['miss']);
    duel.pressSlot(0, RESTING);
    pick(duel, BLOCK);
    press(duel, 0);
    const events = run(duel, 1000);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ damage: 12 - PLAYER.block.reduction, blocked: true });
    expect(duel.castIn(0, 0)).toMatchObject({ taken: 12 - PLAYER.block.reduction });
    expect(events.find((e) => e.kind === 'disable')).toMatchObject({ name: 'Buff' });
    expect(duel.techniques.map((t) => t.name)).toEqual(['Second']);
  });

  it('blocked whole, it disables nothing', () => {
    const foe = enemy((def) => (def.behavior.strings = [{ moves: [flare((a) => (a.hits[0].damage = PLAYER.block.reduction))] }]));
    const duel = duelWith({ foe, setup: { techniques: [BUFFED] } });
    run(duel, 1600);
    pick(duel, BLOCK);
    press(duel, 0);
    const events = run(duel, 1000);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ damage: 0, blocked: true });
    expect(kinds(events)).not.toContain('disable');
    expect(duel.techniques).toHaveLength(1);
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
    const foe = () => enemy((def) => (def.behavior.strings = [{ moves: [flare()], when: { playerTechniques: true } }, { moves: [attack('Poke')] }]));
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

describe('named stances', () => {
  /** A duel whose three stances are the ones given, in order. */
  const withStances = (stances: StanceDef[], fixture: Fixture = {}) => {
    const duel = new Duel({ ...rules(fixture), stances }, {}, () => 0);
    fill(duel);
    return duel;
  };

  it('an evade costs less in its stance alone, and says so', () => {
    const cheap = withStances([{ name: '', description: '', evadeCost: 0.5 }]);
    expect(cheap.slotView(EVADE.stance, EVADE.slot).cost).toBe(0.5);
    pick(cheap, EVADE);
    press(cheap, 0);
    expect(cheap.stances[0].atb.value).toBe(2.5);
    const elsewhere = withStances([{ name: '', description: '' }, { name: '', description: '', evadeCost: 0.5 }]);
    expect(elsewhere.slotView(EVADE.stance, EVADE.slot).cost).toBe(1);
    // nothing else is cheaper
    expect(cheap.slotView(ATTACK.stance, ATTACK.slot).cost).toBe(ATTACK.atb);
  });

  it('Magic channels faster in its stance; Techniques as ever', () => {
    const stances: StanceDef[] = [];
    stances[MAGIC.stance] = { name: '', description: '', magicSpeed: 2 };
    const duel = withStances(stances, { foe: enemy((def) => (def.behavior.openingMs = [99999, 99999])) });
    duel.switchStance(MAGIC.stance);
    duel.pressSlot(MAGIC.slot, 0);
    duel.pressSlot(BUFF.slot, 0);
    run(duel, 250);
    const channelMs = (def: PlacedAction) => (def.use.kind === 'magic' || def.use.kind === 'technique' ? def.use.channelMs : NaN);
    expect(duel.slotView(MAGIC.stance, MAGIC.slot).channelling).toBeCloseTo(500 / channelMs(MAGIC), 5);
    expect(duel.slotView(BUFF.stance, BUFF.slot).channelling).toBeCloseTo(250 / channelMs(BUFF), 5);
  });

  it('a staggered enemy takes more from its stance', () => {
    const stances: StanceDef[] = [];
    stances[ATTACK.stance] = { name: '', description: '', staggerTakes: 4 };
    const duel = withStances(stances, { techniques: [ONE_PLATE] });
    magicAt(duel, 45);
    fill(duel);
    pick(duel, ATTACK);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4 * 4, staggered: true });
  });

  it('Counter: a blocked hit makes the next attack to land do double, once, a miss keeping it', () => {
    const duel = withStances([{ name: '', description: '', counter: 2 }]);
    pick(duel, BLOCK);
    run(duel, 1500);
    press(duel, 0);
    run(duel, 1050);
    release(duel, 0);
    expect(duel.slotView(ATTACK.stance, ATTACK.slot).primed).toBe(true);
    expect(duel.slotView(EVADE.stance, EVADE.slot).primed).toBe(false);
    fill(duel);
    pick(duel, ATTACK);
    expect(kinds(press(duel, 90))).toEqual(['miss']);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 8 });
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4 });
  });

  it('Counter: nothing without a block, or in a plain stance', () => {
    const hurt = withStances([{ name: '', description: '', counter: 2 }]);
    run(hurt, 2600);
    expect(hurt.stances[0].primed).toBe(false);
    const plain = duelWith();
    pick(plain, BLOCK);
    press(plain, 0);
    run(plain, 2600);
    expect(plain.stances[0].primed).toBe(false);
  });

  it('Flow: a crit evade gives back its bar, a plain one doesn’t', () => {
    for (const [angle, bars] of [[POKE_CRIT, 3], [POKE_EDGE, 2]]) {
      const duel = withStances([{ name: '', description: '', critEvadeAtb: 1 }]);
      run(duel, 1600);
      fill(duel);
      pick(duel, EVADE);
      press(duel, angle);
      expect(duel.stances[0].atb.value).toBe(bars);
    }
  });

  it('Reckless: more dealt and more taken, in it alone', () => {
    const reckless = { name: '', description: '', deals: 1.5, takes: 1.5 };
    const duel = withStances([reckless]);
    pick(duel, ATTACK);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 6 });
    expect(run(duel, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 15 });
    const away = withStances([reckless]);
    away.switchStance(1);
    expect(run(away, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 10 });
  });
});

describe('what the view asks', () => {
  it("says how each slot looks: ready, its cost, short of it, a stance's bar", () => {
    const duel = duelWith();
    duel.stances[1].atb.value = 1.5;
    expect(duel.slotView(1, BUFF.slot)).toMatchObject({ ready: true, cost: 2, short: true });
    expect(duel.slotView(1, MAGIC.slot)).toMatchObject({ ready: true, cost: 1, short: false });
    expect(duel.stanceView(1)).toEqual({ value: 1.5, bars: 3, exhausted: false, channelling: false, leaden: false });
  });
});
