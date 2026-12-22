import { describe, expect, it, vi } from 'vitest';
import { ACTIONS, INJURIES } from '../../../src/data/battle';
import { Duel } from '../../../src/model/battle/duel';
import type { InjuryDef, PlacedAction } from '../../../src/model/battle/types';
import { ATTACK, BLOCK, BUFF, EVADE, fill, kinds, MAGIC, pick, POKE_EDGE, press, RESTING, rules, run, tap } from './duelFixtures';

vi.mock('../../../src/data/battle', async (original) => ({ ...(await original<typeof import('../../../src/data/battle')>()), ANNOUNCE_MS: 500 }));

/** A duel with these injuries on its first stance. */
const injured = (injuries: InjuryDef[], actions?: PlacedAction[]): Duel => {
  const duel = new Duel({ ...rules({ actions }), injuries: [injuries, [], []] }, {}, () => 0);
  fill(duel);
  return duel;
};

/** The damage of the first blow to land (Poke, 10, at 2.5s). */
const hurtBy = (duel: Duel): number | undefined => run(duel, 2600).flatMap((e) => (e.kind === 'hurt' ? [e.damage] : []))[0];

describe('injuries', () => {
  it('make a stance take more and deal less, and no other', () => {
    expect(hurtBy(injured([INJURIES.rib]))).toBeCloseTo(12);
    const elsewhere = injured([INJURIES.rib, INJURIES.grip]);
    elsewhere.switchStance(1);
    expect(hurtBy(elsewhere)).toBe(10);
    expect(elsewhere.power).toBe(1);
    expect(injured([INJURIES.grip]).power).toBeCloseTo(0.8);
  });

  it("slow the stance's bar, its channels, and quicken its indicator", () => {
    const duel = injured([INJURIES.ankle, INJURIES.concussion]);
    for (const { atb } of duel.stances) atb.value = 0;
    duel.switchStance(1);
    run(duel, 500);
    expect(duel.stances[0].atb.value).toBeCloseTo(duel.stances[2].atb.value * 0.75);
    const plain = injured([]);
    expect(injured([INJURIES.concussion]).indicatorSpeed).toBeCloseTo(plain.indicatorSpeed * 1.2);
    const caster = injured([INJURIES.nerves], [{ ...MAGIC, stance: 0, slot: 0 }]);
    caster.pressSlot(0, 0);
    expect(caster.casts[0].readyAt).toBeCloseTo(1000 * (4 / 3));
  });

  it('halve what Block takes off', () => {
    const blocking = (duel: Duel) => {
      run(duel, 2300);
      pick(duel, BLOCK);
      press(duel, 0);
      return run(duel, 300).flatMap((e) => (e.kind === 'hurt' ? [e.damage] : []))[0];
    };
    expect(blocking(injured([]))).toBe(4);
    expect(blocking(injured([INJURIES.forearm]))).toBe(7);
    expect(blocking(injured([], [{ ...ACTIONS['block+'], stance: 0, slot: BLOCK.slot }]))).toBe(1);
  });
});

describe('upgrades', () => {
  it('exist for every action, under its name', () => {
    const base = Object.keys(ACTIONS).filter((id) => !id.endsWith('+'));
    for (const id of base) expect(ACTIONS[`${id}+`]).toMatchObject({ name: `${ACTIONS[id].name}+`, atb: ACTIONS[id].atb });
  });

  it('Evade+ gives back a quarter bar when it dodges, and nothing when it misses', () => {
    const plus = { ...ACTIONS['evade+'], stance: 0, slot: EVADE.slot };
    const spent = (actions: PlacedAction[], angle: number) => {
      const duel = injured([], actions);
      run(duel, 1700);
      fill(duel);
      const events = tap(duel, angle);
      return { kind: kinds(events)[0], left: duel.stances[0].atb.value };
    };
    expect(spent([plus], POKE_EDGE)).toEqual({ kind: 'evade', left: 2.25 });
    expect(spent([EVADE], POKE_EDGE)).toEqual({ kind: 'evade', left: 2 });
    expect(spent([plus], RESTING)).toEqual({ kind: 'miss', left: 2 });
  });

  it("don't stack a Technique with itself upgraded", () => {
    const duel = injured([], [{ ...BUFF, stance: 0, slot: 0 }, { ...ACTIONS['buff+'], stance: 0, slot: 1 }, ATTACK]);
    duel.pressSlot(0, 0);
    expect(duel.pressSlot(1, 0)).toEqual([]);
    run(duel, 1100);
    expect(duel.techniques).toHaveLength(1);
    fill(duel);
    expect(duel.pressSlot(1, 0)).toEqual([]);
  });
});
