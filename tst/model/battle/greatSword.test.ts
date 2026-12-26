/** The Great Sword's set: Cleave, Cut Through, Sever, Punish and the Poise stance. */
import { describe, expect, it, vi } from 'vitest';
import { ACTIONS, STANCES } from '../../../src/data/battle';
import { Duel, type PlayerTechnique } from '../../../src/model/battle/duel';
import type { PlacedAction } from '../../../src/model/battle/types';
import { attack, ATTACK, duelWith, enemy, fill, kinds, pick, press, release, RESTING, rules, run, technique, type Fixture } from './duelFixtures';

vi.mock('../../../src/data/battle', async (original) => ({ ...(await original<typeof import('../../../src/data/battle')>()), ANNOUNCE_MS: 500 }));

const CLEAVE: PlacedAction = { ...ACTIONS.cleave, stance: 0, slot: 0 };
const CUT: PlacedAction = { ...ACTIONS['cut-through'], stance: 0, slot: 1 };
const PUNISH: PlayerTechnique = { name: 'Punish', stance: 2, slot: 0, effect: { kind: 'punish', multiplier: 2 } };
/** On the zone at 225°, clear of its crit band. */
const NEXT = 225 - 8;

describe('Cleave', () => {
  const cleaving = (from: number) => {
    const duel = duelWith({ actions: [CLEAVE] });
    pick(duel, CLEAVE);
    duel.indicator = from;
    expect(kinds(press(duel, from))).toEqual(['swing']);
    return duel;
  };

  it('hits hard from one zone to the next, paying as it is let go', () => {
    const duel = cleaving(RESTING);
    expect(duel.stances[0].atb.value).toBe(3);
    expect(release(duel, NEXT)).toMatchObject([{ kind: 'strike', damage: 12, crit: false }]);
    expect(duel.stances[0].atb.value).toBe(1);
    expect(release(cleaving(RESTING), 225)).toMatchObject([{ kind: 'strike', damage: 16, crit: true }]);
  });

  it('is weak with one end off, or on any other two zones, and misses with both off', () => {
    expect(release(cleaving(RESTING), 180)).toMatchObject([{ kind: 'strike', damage: 3 }]);
    expect(release(cleaving(90), NEXT)).toMatchObject([{ kind: 'strike', damage: 3 }]);
    expect(release(cleaving(RESTING), RESTING + 5)).toMatchObject([{ kind: 'strike', damage: 3 }]);
    expect(release(cleaving(RESTING), 315)).toMatchObject([{ kind: 'strike', damage: 3 }]);
    expect(kinds(release(cleaving(90), 100))).toEqual(['miss']);
  });

  it('can be held for a better moment, draining a bar a second, and goes off once that runs out', () => {
    const duel = cleaving(RESTING);
    // a whole lap (2.25s) and on to the zone at 225 again
    run(duel, 2250);
    expect(duel.hold).not.toBeNull();
    expect(duel.stances[0].atb.value).toBeLessThan(1.7);
    // what's left doesn't cover it: it lands, then exhausts the stance
    expect(release(duel, 225)).toMatchObject([{ kind: 'exhausted' }, { kind: 'strike', damage: 16, crit: true }]);

    const spent = cleaving(RESTING);
    spent.stances[0].atb.value = 0.5;
    expect(kinds(run(spent, 1500))).toContain('exhausted');
    expect(spent.hold).toBeNull();
  });

  it('goes off where the indicator is on a switch of stance', () => {
    const duel = cleaving(RESTING);
    duel.indicator = NEXT;
    expect(duel.switchStance(1)).toMatchObject([{ kind: 'strike', damage: 12 }, { kind: 'switch' }]);
  });
});

describe('Cut Through', () => {
  /** Poke (30° wide at 0°, 10 damage) on the ring, landing at 2.5s. */
  const facing = (at = 1600, fixture: Fixture = {}) => {
    const duel = duelWith({ actions: [CUT, ATTACK], ...fixture });
    run(duel, at);
    pick(duel, CUT);
    return duel;
  };

  it('timed at both ends, the hit misses and the enemy is hurt', () => {
    const duel = facing();
    duel.indicator = 345;
    expect(kinds(press(duel, 345))).toEqual(['swing']);
    expect(release(duel, 15)).toMatchObject([{ kind: 'cut', damage: 6 }]);
    expect(duel.enemy.health).toBe(94);
    expect(kinds(run(duel, 1500))).not.toContain('hurt');
    expect(duel.stances[0].atb.value).toBeLessThan(3);
  });

  it('mistimed at either end it is a miss, and the hit lands', () => {
    const late = facing();
    expect(kinds(press(late, 0))).toEqual(['miss']);
    expect(late.hold).toBeNull();
    const early = facing();
    early.indicator = 345;
    press(early, 345);
    expect(kinds(release(early, 0))).toEqual(['miss']);
    expect(kinds(run(early, 1500))).toContain('hurt');
    expect(kinds(press(facing(), 90))).toEqual(['miss']);
  });

  it('held past the arc, it is over', () => {
    const duel = facing();
    duel.indicator = 345;
    press(duel, 345);
    expect(kinds(run(duel, 400))).toContain('miss');
    expect(duel.hold).toBeNull();
  });

  it('the hit waits for a stroke under way', () => {
    const duel = facing(2450);
    duel.indicator = 345;
    press(duel, 345);
    expect(kinds(run(duel, 150))).not.toContain('hurt');
    expect(kinds(release(duel, 15))).toEqual(['cut']);
    expect(duel.health).toBe(100);
  });

  it('does nothing to a cast', () => {
    const duel = facing(1600, { foe: enemy((def) => (def.behavior.strings = [{ moves: [attack('Bolt', 10, (a) => (a.cast = true))] }])) });
    expect(kinds(press(duel, 345))).toEqual(['miss']);
  });
});

describe('Sever', () => {
  const SEVER: PlacedAction = { ...ACTIONS.sever, stance: 0, slot: 2, use: { kind: 'magic', channelMs: 500, damage: 4, breaks: 'pair' } };
  const three = technique({ kind: 'plate', sets: [[0, 1, 2]], heavyFrom: 20, takes: 0.5 }, 'Plate');
  const ready = () => {
    const duel = duelWith({ techniques: [three], actions: [SEVER] });
    pick(duel, SEVER);
    press(duel, 0);
    run(duel, 500);
    expect(kinds(press(duel, 45))).toEqual(['swing']);
    return duel;
  };

  it('breaks what is at both ends, and nothing between', () => {
    const duel = ready();
    const events = release(duel, 225);
    expect(events).toMatchObject([{ kind: 'magic', damage: 4 }]);
    expect(duel.enemy.built).toBe(1);
    expect(duel.enemy.sunder(135)).toHaveLength(1);
    expect(duel.casts).toEqual([]);
  });

  it('breaks one with one end off; the last of them staggers', () => {
    const duel = ready();
    release(duel, 90);
    expect(duel.enemy.built).toBe(2);
    fill(duel);
    press(duel, 0);
    run(duel, 500);
    press(duel, 135);
    expect(kinds(release(duel, 225))).toEqual(['magic', 'stagger']);
  });

  it('broken while it is held, it does nothing', () => {
    const duel = ready();
    duel.casts = [];
    expect(kinds(release(duel, 225))).toEqual(['hold-end']);
    expect(duel.enemy.built).toBe(3);
  });
});

describe('Punish', () => {
  it('makes attacks stronger only while the enemy is attacking', () => {
    const duel = duelWith({ setup: { techniques: [PUNISH] } });
    pick(duel, ATTACK);
    expect(press(duel, RESTING)[0]).toMatchObject({ damage: 4 });
    run(duel, 1100);
    expect(press(duel, RESTING)[0]).toMatchObject({ damage: 8 });
    run(duel, 500);
    expect(duel.slotView(0, ATTACK.slot).primed).toBe(true);
    fill(duel);
    expect(press(duel, RESTING)[0]).toMatchObject({ damage: 8 });
    run(duel, 1200);
    fill(duel);
    expect(press(duel, RESTING)[0]).toMatchObject({ damage: 4 });
    expect(duel.techniques).toHaveLength(1);
  });
});

describe('Poise', () => {
  const poised = () => {
    const duel = new Duel({ ...rules({ actions: [{ ...ACTIONS.charge, stance: 0, slot: 0 }, CUT] }), stances: [STANCES.poise, null, null] }, {}, () => 0);
    fill(duel);
    return duel;
  };

  it('softens hits while holding an attack, not otherwise', () => {
    const holding = poised();
    run(holding, 2000);
    holding.pressSlot(0, 0);
    run(holding, 600);
    expect(holding.health).toBeCloseTo(100 - 10 * (2 / 3));
    const idle = poised();
    run(idle, 2600);
    expect(idle.health).toBe(90);
  });

  it('softens a hit cut at the wrong moment', () => {
    const duel = poised();
    run(duel, 1600);
    duel.pressSlot(1, 0);
    run(duel, 1000);
    expect(duel.health).toBeCloseTo(100 - 10 * (2 / 3));
  });
});
