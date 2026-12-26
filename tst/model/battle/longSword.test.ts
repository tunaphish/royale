/** The Long Sword's set: Spellcutter, Foresight, Kindle, Untouchable and the Spirit Blade stance. */
import { describe, expect, it, vi } from 'vitest';
import { ACTIONS, STANCES } from '../../../src/data/battle';
import { Duel, type PlayerTechnique } from '../../../src/model/battle/duel';
import type { PlacedAction } from '../../../src/model/battle/types';
import { attack, ATTACK, duelWith, enemy, EVADE, fill, kinds, OPENING, pick, POKE_CRIT, POKE_EDGE, press, RESTING, rules, run, tap, type Fixture } from './duelFixtures';

vi.mock('../../../src/data/battle', async (original) => ({ ...(await original<typeof import('../../../src/data/battle')>()), ANNOUNCE_MS: 500 }));

const CUTTER: PlacedAction = { ...ACTIONS.spellcutter, stance: 0, slot: 0 };
const FORESIGHT: PlacedAction = { ...ACTIONS.foresight, stance: 0, slot: 1 };
const UNTOUCHABLE: PlayerTechnique = { name: 'Untouchable', stance: 2, slot: 0, effect: { kind: 'untouchable', damage: 4 } };
const bolt = () => enemy((def) => (def.behavior.strings = [{ moves: [attack('Bolt', 10, (a) => (a.cast = true))] }]));

describe('Spellcutter', () => {
  it('does more on a cast, but counts toward stopping it as a plain blow', () => {
    const duel = duelWith({ foe: bolt(), actions: [CUTTER] });
    pick(duel, CUTTER);
    expect(press(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4 });
    run(duel, 1600);
    fill(duel);
    expect(press(duel, 0)).toMatchObject([{ kind: 'cast-hit', taken: 4, threshold: 12 }, { kind: 'strike', damage: 10 }]);
  });
});

describe('Foresight', () => {
  /** Poke dodged at 10°: the zone at 45° is next. */
  const opened = (at = POKE_EDGE) => {
    const duel = duelWith({ actions: [FORESIGHT, ATTACK] });
    run(duel, 1600);
    pick(duel, FORESIGHT);
    duel.indicator = at;
    expect(kinds(tap(duel, at))).toEqual(['evade']);
    pick(duel, ATTACK);
    return duel;
  };

  it('opens the next zone: an attack there does double, once', () => {
    const duel = opened();
    expect(duel.slotView(0, ATTACK.slot).primed).toBe(true);
    expect(press(duel, OPENING)[0]).toMatchObject({ damage: 8 });
    expect(press(duel, OPENING)[0]).toMatchObject({ damage: 4 });
  });

  it('is for that zone alone, and gone once it is passed', () => {
    const elsewhere = opened();
    expect(press(elsewhere, RESTING)[0]).toMatchObject({ damage: 4 });
    expect(press(elsewhere, OPENING)[0]).toMatchObject({ damage: 8 });
    const late = opened();
    // 46° to the zone's far edge, at 160°/s: 0.29s
    run(late, 200);
    expect(late.slotView(0, ATTACK.slot).primed).toBe(true);
    run(late, 150);
    expect(late.slotView(0, ATTACK.slot).primed).toBe(false);
    expect(press(late, OPENING)[0]).toMatchObject({ damage: 4 });
  });

  it('opens nothing on a miss', () => {
    const duel = duelWith({ actions: [FORESIGHT, ATTACK] });
    pick(duel, FORESIGHT);
    expect(kinds(tap(duel, 20))).toEqual(['miss']);
    expect(press(duel, 20)).toBeDefined();
    expect(duel.slotView(0, ATTACK.slot).primed).toBe(false);
  });
});

describe('Kindle', () => {
  it('makes attacks stronger while it channels, not once it is cast', () => {
    const KINDLE: PlacedAction = { ...ACTIONS.kindle, stance: 0, slot: 2, use: { kind: 'magic', channelMs: 1000, damage: 4, kindles: 1.5 } };
    const duel = duelWith({ actions: [KINDLE, ATTACK] });
    duel.pressSlot(KINDLE.slot, 0);
    expect(duel.pressSlot(ATTACK.slot, RESTING)[0]).toMatchObject({ damage: 6 });
    run(duel, 1000);
    fill(duel);
    expect(duel.pressSlot(ATTACK.slot, RESTING)[0]).toMatchObject({ damage: 4 });
    expect(kinds(duel.pressSlot(KINDLE.slot, RESTING))).toEqual(['magic']);
  });
});

describe('Untouchable', () => {
  it('cuts the enemy for each hit dodged, and can win the HP bar', () => {
    const dodging = (fixture: Fixture = {}) => {
      const duel = duelWith({ setup: { techniques: [UNTOUCHABLE] }, ...fixture });
      run(duel, 1600);
      pick(duel, EVADE);
      return duel;
    };
    const duel = dodging();
    expect(tap(duel, POKE_EDGE)).toMatchObject([{ kind: 'evade' }, { kind: 'thorns-back', damage: 4 }]);
    expect(duel.enemy.health).toBe(96);
    expect(kinds(tap(dodging(), 90))).toEqual(['miss']);
    const last = dodging();
    last.enemy.health = 4;
    expect(kinds(tap(last, POKE_CRIT))).toEqual(['evade', 'thorns-back', 'end']);
    expect(last.result).toBe('won');
  });
});

describe('Spirit Blade', () => {
  const HEAVY: PlacedAction = { ...ATTACK, atb: 0, use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 20, critDamage: 20 } } } };
  const streaking = () => new Duel({ ...rules({ actions: [HEAVY], foe: enemy((def) => (def.health = 1000)) }), stances: [STANCES['spirit-blade'], null, null] }, {}, () => 0);
  const hit = (duel: Duel) => duel.pressSlot(HEAVY.slot, RESTING)[0];

  it('each attack that lands makes the next stronger, up to its most', () => {
    const duel = streaking();
    expect([1, 2, 3, 4, 5, 6].map(() => (hit(duel) as { damage: number }).damage)).toEqual([20, 23, 26, 29, 32, 32]);
    expect(duel.stanceView(0).streak).toBe(6);
  });

  it('a miss starts it over, and so does getting hurt', () => {
    const missed = streaking();
    hit(missed);
    expect(kinds(missed.pressSlot(HEAVY.slot, 90))).toEqual(['miss']);
    expect(hit(missed)).toMatchObject({ damage: 20 });
    const hurt = streaking();
    hit(hurt);
    run(hurt, 2600);
    expect(hurt.health).toBe(90);
    expect(hit(hurt)).toMatchObject({ damage: 20 });
  });
});
