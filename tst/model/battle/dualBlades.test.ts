/** The Dual Blades' set: Flicker, Weave, Twin Fangs, Bleed and the Blood Debt stance. */
import { describe, expect, it, vi } from 'vitest';
import { ACTIONS, STANCES } from '../../../src/data/battle';
import { Duel, type PlayerTechnique } from '../../../src/model/battle/duel';
import type { PlacedAction } from '../../../src/model/battle/types';
import { ATTACK, duelWith, fill, kinds, pick, press, RESTING, rules, run, tap, technique, TEST_PLAYER } from './duelFixtures';

vi.mock('../../../src/data/battle', async (original) => ({ ...(await original<typeof import('../../../src/data/battle')>()), ANNOUNCE_MS: 500 }));

const FLICKER: PlacedAction = { ...ACTIONS.flicker, stance: 0, slot: 0 };
const WEAVE: PlacedAction = { ...ACTIONS.weave, stance: 0, slot: 1 };
const BLEED: PlayerTechnique = { name: 'Bleed', stance: 2, slot: 0, effect: { kind: 'bleed', damage: 2 } };

describe('Flicker', () => {
  const flicking = () => {
    const duel = duelWith({ actions: [FLICKER, ATTACK] });
    pick(duel, FLICKER);
    duel.indicator = RESTING;
    return duel;
  };

  it('pays for the first tap on a zone, slows the ring, and more taps there are free', () => {
    const duel = flicking();
    expect(tap(duel, RESTING)).toMatchObject([{ kind: 'strike', damage: 2 }]);
    expect(duel.indicatorSpeed).toBe(60);
    tap(duel, RESTING + 3);
    expect(tap(duel, 135)).toMatchObject([{ kind: 'strike', damage: 4, crit: true }]);
    expect(duel.stances[0].atb.value).toBe(2);
  });

  it('is over once past the zone: the ring is back to speed, and the next zone is paid for', () => {
    const duel = flicking();
    tap(duel, RESTING);
    // 19° to the zone's far edge, at 60°/s
    run(duel, 300);
    expect(duel.indicatorSpeed).toBe(60);
    run(duel, 50);
    expect(duel.indicatorSpeed).toBe(TEST_PLAYER.indicatorSpeed);
    fill(duel);
    tap(duel, 225);
    expect(duel.stances[0].atb.value).toBe(2);
  });

  it('gives nothing free on a miss, elsewhere, or to another attack', () => {
    const missed = flicking();
    expect(kinds(tap(missed, 90))).toEqual(['miss']);
    expect(missed.indicatorSpeed).toBe(TEST_PLAYER.indicatorSpeed);
    const other = flicking();
    tap(other, RESTING);
    pick(other, ATTACK);
    tap(other, RESTING);
    expect(other.stances[0].atb.value).toBe(1);
  });
});

describe('Weave', () => {
  it('dodges, then every more tap in the arc is free and cuts', () => {
    const duel = duelWith({ actions: [WEAVE], setup: { techniques: [BLEED] } });
    run(duel, 1600);
    fill(duel);
    pick(duel, WEAVE);
    duel.indicator = 350;
    expect(kinds(tap(duel, 350))).toEqual(['evade']);
    expect(duel.indicatorSpeed).toBe(60);
    expect(tap(duel, 355)).toMatchObject([{ kind: 'thorns-back', damage: 2 }, { kind: 'bleed', damage: 2 }]);
    expect(duel.stances[0].atb.value).toBe(2);
    expect(duel.enemy.health).toBe(96);
    expect(kinds(run(duel, 1500))).not.toContain('hurt');
    fill(duel);
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.stances[0].atb.value).toBe(2);
  });
});

describe('Twin Fangs', () => {
  it('fires twice from one channel, each breaking where it lands', () => {
    const FANGS: PlacedAction = { ...ACTIONS['twin-fangs'], stance: 0, slot: 2, use: { kind: 'magic', channelMs: 500, damage: 2, shots: 2 } };
    const plate = technique({ kind: 'plate', sets: [[0, 1]], heavyFrom: 20, takes: 0.5 }, 'Plate');
    const duel = duelWith({ techniques: [plate], actions: [FANGS] });
    pick(duel, FANGS);
    press(duel, 0);
    run(duel, 500);
    expect(duel.slotView(0, 2)).toMatchObject({ cast: true, chainOf: 2, chain: 2 });
    expect(press(duel, 45)).toMatchObject([{ kind: 'magic', damage: 2 }]);
    expect(duel.enemy.built).toBe(1);
    expect(duel.slotView(0, 2)).toMatchObject({ cast: true, chain: 1 });
    expect(kinds(press(duel, 135))).toEqual(['magic', 'stagger']);
    expect(duel.casts).toEqual([]);
  });
});

describe('Bleed', () => {
  it('adds the same to every attack that lands, a Stagger or not, and nothing to a miss', () => {
    const duel = duelWith({ setup: { techniques: [BLEED] } });
    pick(duel, ATTACK);
    expect(press(duel, RESTING)).toMatchObject([{ kind: 'strike', damage: 4 }, { kind: 'bleed', damage: 2 }]);
    expect(kinds(press(duel, 90))).toEqual(['miss']);
    duel.enemy.stagger(duel.clock, 5000);
    expect(press(duel, RESTING)).toMatchObject([{ damage: 12 }, { kind: 'bleed', damage: 2 }]);
  });
});

describe('Blood Debt', () => {
  it('makes attacks from the other stances stronger while its stance is exhausted', () => {
    const HEAVY: PlacedAction = { ...ATTACK, stance: 1, use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 20, critDamage: 20 } } } };
    const duel = new Duel({ ...rules({ actions: [ATTACK, HEAVY] }), stances: [STANCES['blood-debt'], null, null] }, {}, () => 0);
    duel.stances[0].atb.value = 0.5;
    expect(kinds(duel.pressSlot(ATTACK.slot, RESTING))).toEqual(['exhausted', 'strike']);
    duel.switchStance(1);
    expect(duel.slotView(1, HEAVY.slot).primed).toBe(true);
    expect(duel.pressSlot(HEAVY.slot, RESTING)[0]).toMatchObject({ damage: 35 });
    // back up: half a bar at twice the rate, 0.7s
    run(duel, 800);
    expect(duel.pressSlot(HEAVY.slot, RESTING)[0]).toMatchObject({ damage: 20 });
  });
});
