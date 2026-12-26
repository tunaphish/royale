/** The big attacks' set: Grit, Shatter, Overload and the Off Balance stance. */
import { describe, expect, it, vi } from 'vitest';
import { ACTIONS, STANCES } from '../../../src/data/battle';
import { Duel, type PlayerTechnique } from '../../../src/model/battle/duel';
import type { PlacedAction } from '../../../src/model/battle/types';
import { announcedAt, attack, ATTACK, BLOCK, duelWith, enemy, EVADE, fill, kinds, MAGIC, OPENING, pick, POKE_EDGE, press, release, RESTING, rules, run, tap, technique, type Fixture } from './duelFixtures';

vi.mock('../../../src/data/battle', async (original) => ({ ...(await original<typeof import('../../../src/data/battle')>()), ANNOUNCE_MS: 500 }));

const GRIT: PlacedAction = { ...ACTIONS.grit, stance: 0, slot: 0 };
/** An attack of `damage`, crit or not. */
const heavy = (damage: number): PlacedAction => ({ ...ATTACK, use: { kind: 'tap', tap: { kind: 'blow', blow: { damage, critDamage: damage } } } });
const OVERLOAD: PlayerTechnique = { name: 'Overload', stance: 1, slot: 1, effect: { kind: 'overload', multiplier: 2.5 } };

describe('Grit', () => {
  /** Poke's 10 held back, and Grit let go. */
  const gritted = (damage = 4, fixture: Fixture = {}) => {
    const duel = duelWith({ actions: [GRIT, EVADE, BLOCK, heavy(damage), MAGIC], ...fixture });
    run(duel, 2000);
    pick(duel, GRIT);
    press(duel, 0);
    const events = run(duel, 600);
    release(duel, 0);
    fill(duel);
    pick(duel, ATTACK);
    return { duel, events };
  };

  it('holds damage back', () => {
    const { duel, events } = gritted();
    expect(events.find((e) => e.kind === 'held')).toMatchObject({ damage: 10 });
    expect(kinds(events)).not.toContain('hurt');
    expect(duel.health).toBe(100);
    expect(duel.held).toBe(10);
  });

  it('adds hits together, without the casts feeling them', () => {
    const duel = duelWith({ foe: enemy((def) => (def.behavior.strings = [{ moves: [attack('Twice', 7, (a) => a.hits.push({ ...a.hits[0], windupMs: 1300 }))] }])), actions: [GRIT, { ...MAGIC, stance: 0, slot: 1, use: { kind: 'magic', channelMs: 9000, damage: 8 } }] });
    duel.pressSlot(1, 0);
    run(duel, 1500);
    pick(duel, GRIT);
    press(duel, 0);
    fill(duel);
    const events = run(duel, 2400);
    expect(events.filter((e) => e.kind === 'held')).toHaveLength(2);
    expect(duel.held).toBe(14);
    expect(duel.casts[0].taken).toBe(0);
  });

  it('the next attack cancels what it deals, and the rest is taken', () => {
    const { duel } = gritted(4);
    expect(press(duel, RESTING).at(-1)).toEqual({ kind: 'settled', damage: 6 });
    expect(duel.health).toBe(94);
    expect(duel.held).toBe(0);
  });

  it('a big enough attack cancels it all; a miss, none', () => {
    const big = gritted(12).duel;
    expect(press(big, RESTING).at(-1)).toEqual({ kind: 'settled', damage: 0 });
    expect(big.health).toBe(100);
    const missed = gritted(12).duel;
    expect(kinds(press(missed, 90))).toEqual(['miss', 'settled']);
    expect(missed.health).toBe(90);
  });

  it('hurt again first, it is all taken; a hit evaded or blocked whole leaves it', () => {
    const hurt = gritted().duel;
    expect(kinds(run(hurt, 6500))).toContain('settled');
    expect(hurt.health).toBe(80);

    const evaded = gritted().duel;
    run(evaded, 5600);
    pick(evaded, EVADE);
    expect(kinds(tap(evaded, POKE_EDGE))).toContain('evade');
    run(evaded, 800);
    expect(evaded.held).toBe(10);

    const blocked = gritted(4, { foe: enemy((def) => (def.behavior.strings = [{ moves: [attack('Jab', 5)] }])) }).duel;
    run(blocked, 5600);
    pick(blocked, BLOCK);
    press(blocked, 0);
    run(blocked, 900);
    expect(blocked.held).toBe(5);
    expect(blocked.health).toBe(100);
  });

  it('a switch of stance and Magic leave it; winning clears it', () => {
    const { duel } = gritted();
    duel.switchStance(1);
    duel.pressSlot(MAGIC.slot, 0);
    run(duel, 1100);
    expect(kinds(duel.pressSlot(MAGIC.slot, RESTING))).toEqual(['magic']);
    expect(duel.held).toBe(10);
    duel.switchStance(0);
    duel.enemy.health = 1;
    expect(kinds(press(duel, RESTING))).toEqual(['strike', 'end']);
    expect(duel.health).toBe(100);
  });

  it('what is left can take the player down at once; fleeing leaves them 1 HP', () => {
    const { duel } = gritted();
    duel.health = 5;
    expect(kinds(press(duel, 90))).toEqual(['miss', 'settled', 'end']);
    expect(duel.result).toBe('lost');
    const fled = gritted().duel;
    fled.health = 5;
    fled.flee();
    expect(fled.health).toBe(1);
  });

  it('enemy Magic still takes a Technique through it', () => {
    const foe = enemy((def) => (def.behavior.strings = [{ moves: [attack('Bolt', 10, (a) => (a.cast = true))] }]));
    const { events } = gritted(4, { foe, setup: { techniques: [OVERLOAD] } });
    expect(kinds(events)).toEqual(expect.arrayContaining(['held', 'disable']));
  });
});

describe('Overload', () => {
  it('makes the next attack 2.5 times as strong, and is used up', () => {
    const duel = duelWith({ setup: { techniques: [OVERLOAD] } });
    pick(duel, ATTACK);
    expect(duel.slotView(0, ATTACK.slot).primed).toBe(true);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 10 });
    expect(duel.techniques).toEqual([]);
    expect(duel.slotView(0, ATTACK.slot).primed).toBe(false);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4 });
  });

  it('is used up by a miss, not by an evade or Magic', () => {
    const duel = duelWith({ setup: { techniques: [OVERLOAD] } });
    pick(duel, EVADE);
    tap(duel, 90);
    pick(duel, MAGIC);
    press(duel, 0);
    run(duel, 1000);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'magic', damage: 8 });
    expect(duel.techniques).toHaveLength(1);
    pick(duel, ATTACK);
    expect(kinds(press(duel, 90))).toEqual(['miss']);
    expect(duel.techniques).toEqual([]);
  });
});

describe('Shatter', () => {
  const SHATTER: PlacedAction = { ...ACTIONS.shatter, stance: 1, slot: 0, use: { kind: 'magic', channelMs: 1000, damage: 4, nextAttack: 2 } };
  const plate = technique({ kind: 'plate', sets: [[0, 1]], heavyFrom: 20, takes: 0.5 }, 'Plate');
  const fired = (at: number, setup = {}) => {
    const duel = duelWith({ techniques: [plate], actions: [SHATTER, ATTACK], setup });
    pick(duel, SHATTER);
    press(duel, 0);
    run(duel, 1000);
    press(duel, at);
    pick(duel, ATTACK);
    return duel;
  };

  it('breaking something doubles the next attack, from any stance, once', () => {
    const duel = fired(OPENING);
    expect(duel.enemy.built).toBe(1);
    expect(press(duel, 225 + 8)[0]).toMatchObject({ kind: 'strike', damage: 8 });
    expect(press(duel, 225 + 8)[0]).toMatchObject({ kind: 'strike', damage: 4 });
  });

  it('is lost on a miss, and does nothing if nothing broke', () => {
    const missed = fired(OPENING);
    press(missed, 90);
    expect(press(missed, 225 + 8)[0]).toMatchObject({ damage: 4 });
    expect(press(fired(225 + 8), 225 + 8)[0]).toMatchObject({ damage: 4 });
  });

  it('multiplies with Overload', () => {
    expect(press(fired(OPENING, { techniques: [OVERLOAD] }), 225 + 8)[0]).toMatchObject({ damage: 20 });
  });
});

describe('Off Balance', () => {
  const offBalance = (damage: number): Duel => {
    const duel = new Duel({ ...rules({ actions: [heavy(damage)] }), stances: [STANCES['off-balance'], null, null] }, {}, () => 0);
    fill(duel);
    pick(duel, ATTACK);
    return duel;
  };

  it("a big attack puts off the action the enemy is waiting to do; a small one doesn't", () => {
    const big = offBalance(10);
    expect(kinds(press(big, RESTING))).toEqual(['strike', 'daze']);
    // it would have come at 1s
    expect(announcedAt(big, 4000)[0]).toBe(2500);
    const small = offBalance(9);
    expect(kinds(press(small, RESTING))).toEqual(['strike']);
    expect(announcedAt(small, 4000)[0]).toBe(1000);
  });

  it('mid-attack, it puts off the one after', () => {
    const duel = offBalance(10);
    run(duel, 1200);
    press(duel, RESTING);
    // it would have come at 7.5s
    expect(announcedAt(duel, 9000)[0]).toBe(9000);
  });

  it("a Stagger's own bonus doesn't make an attack big; staggered, its first action after comes later", () => {
    const small = offBalance(4);
    small.enemy.stagger(0, 1000);
    expect(press(small, RESTING)[0]).toMatchObject({ damage: 12 });
    expect(announcedAt(small, 4000)[0]).toBe(2000);
    const big = offBalance(10);
    big.enemy.stagger(0, 1000);
    press(big, RESTING);
    expect(announcedAt(big, 5000)[0]).toBe(3500);
  });
});

describe('Soft Spot', () => {
  const SOFT: PlayerTechnique = { name: 'Soft Spot', stance: 1, slot: 1, effect: { kind: 'soft-spot', each: 0.5, most: 1.5 } };
  const duelling = (techniques = [SOFT]) => {
    const duel = duelWith({ foe: enemy((def) => (def.health = 1000)), setup: { techniques } });
    pick(duel, ATTACK);
    return duel;
  };
  /** An attack at `angle`, the indicator there; then on, out of the zone. */
  const strike = (duel: Duel, angle: number, away = true) => {
    fill(duel);
    duel.indicator = angle;
    const [event] = press(duel, angle);
    if (away) {
      duel.indicator = 180;
      duel.tick(0);
    }
    return event;
  };

  it('does more each time round on the same zone, up to its most', () => {
    const duel = duelling();
    expect([1, 2, 3, 4, 5].map(() => (strike(duel, RESTING) as { damage: number }).damage)).toEqual([4, 6, 8, 10, 10]);
  });

  it('starts over on another zone, not on a miss', () => {
    const duel = duelling();
    strike(duel, RESTING);
    expect(strike(duel, 90)).toMatchObject({ kind: 'miss' });
    expect(strike(duel, RESTING)).toMatchObject({ damage: 6 });
    expect(strike(duel, 225 + 8)).toMatchObject({ damage: 4 });
    expect(strike(duel, RESTING)).toMatchObject({ damage: 4 });
  });

  it('counts several in one pass as one', () => {
    const duel = duelling();
    expect(strike(duel, RESTING, false)).toMatchObject({ damage: 4 });
    expect(strike(duel, RESTING)).toMatchObject({ damage: 4 });
    expect(strike(duel, RESTING, false)).toMatchObject({ damage: 6 });
    expect(strike(duel, RESTING)).toMatchObject({ damage: 6 });
    expect(strike(duel, RESTING)).toMatchObject({ damage: 8 });
  });

  it('is nothing without the Technique', () => {
    const duel = duelling([]);
    strike(duel, RESTING);
    expect(strike(duel, RESTING)).toMatchObject({ damage: 4 });
  });
});
