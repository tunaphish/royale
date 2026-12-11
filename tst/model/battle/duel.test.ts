import { describe, expect, it } from 'vitest';
import { Duel, type DuelEvent } from '../../../src/model/battle/duel';
import { LIMBS, PLAYER } from '../../../src/data/battle';
import type { DuelRules, EnemyDef, LimbId, TechniqueDef } from '../../../src/model/battle/types';

/** Every kind of technique, so the rules are tested beyond the demo's loadout. Sweep shares the left leg's quadrant in `withSweep`. */
const LOADOUT: TechniqueDef[] = [
  { name: 'Charge', limb: 'right-arm', cooldownMs: 6000, effect: { kind: 'charge', chargeMs: 1200, damage: 12, maxDamage: 30, critBonus: 12, maxIndicatorSpeed: 360 } },
  { name: 'Parry', limb: 'left-arm', cooldownMs: 5000, indicatorSpeed: 280, cost: 2, effect: { kind: 'parry' } },
  { name: 'Evade', limb: 'left-leg', cooldownMs: 3000, indicatorSpeed: 200, cost: 0, effect: { kind: 'evade' } },
  { name: 'Flurry', limb: 'right-leg', cooldownMs: 8000, effect: { kind: 'flurry', damage: 3, critDamage: 6, indicatorSpeed: 30 } },
];

/**
 * A small enemy, on the real player tuning: one light attack, and a ward on
 * its left arm (covering the right arm) that only fills late, at a minute
 * (`wardAtStart` fills it at 2s). With `random` at 0 its first attack is
 * announced at 1s, on the ring at 1.5s and lands at 2.5s on the left arm
 * (315°), the first limb. Casting takes 500ms.
 */
const enemy = (change: (def: EnemyDef) => void = () => {}): EnemyDef => {
  const def: EnemyDef = {
    name: 'Dummy',
    character: 'thief',
    background: 'forest',
    health: 100,
    rounds: { actions: [1, 1], gapMs: [1000, 1000], restMs: [5000, 5000] },
    openingMs: [1000, 1000],
    announceMs: 500,
    castMs: 500,
    music: 'knight',
    attacks: [
      { name: 'Poke', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }] },
      { name: 'Prod', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }] },
    ],
    techniques: [
      { name: 'Ward', limb: 'left-arm', startsAt: 60000, fillMs: 2000, breakDamage: 10, refillDelayMs: 1000, effect: { kind: 'ward', limbs: ['right-arm'] } },
    ],
  };
  change(def);
  return def;
};

/** The fixture with a signature attack, Big Swing (heavy, 30 damage, 12s cooldown), filled at 2s on the right leg. */
const withSignature = (): EnemyDef => enemy((def) => {
  def.techniques[0] = {
    name: 'Big Swing', limb: 'right-leg', startsAt: 0, fillMs: 2000, breakDamage: 50, refillDelayMs: 1000,
    effect: { kind: 'attack', cooldownMs: 12000, attack: { name: 'Big Swing', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 30, weight: 'heavy' }] } },
  };
});

/** The fixture with its ward filled at 2s, on `limb` (the left arm if left out). */
const wardAtStart = (limb: LimbId = 'left-arm'): EnemyDef => enemy((def) => Object.assign(def.techniques[0], { startsAt: 0, limb }));

/** The real player tuning, but starting with a full gauge, so tests can act at once. */
const FRESH = { ...PLAYER, stamina: { ...PLAYER.stamina, start: PLAYER.stamina.max } };

const rules = (def = enemy()): DuelRules => ({ player: FRESH, limbs: LIMBS, techniques: LOADOUT, enemy: def });

const duelWith = (def = enemy(), setup = {}): Duel => new Duel(rules(def), setup, () => 0);

/** Runs the duel for `ms` in 50ms frames, returning everything it reported. */
const run = (duel: Duel, ms: number): DuelEvent[] => {
  const events: DuelEvent[] = [];
  for (let t = 0; t < ms; t += 50) events.push(...duel.tick(Math.min(50, ms - t)));
  return events;
};

const tap = (duel: Duel, angle: number): DuelEvent[] => [...duel.pressButton(angle), ...duel.releaseButton(angle)];

const kinds = (events: DuelEvent[]): string[] => events.map((e) => e.kind);

/** Infuses a technique at once, without taking time. */
const infuse = (duel: Duel, limb: LimbId): void => {
  duel.slots[limb]!.mana = PLAYER.mana.slotCost;
};

/** Infuses a technique and commits its active to the button. */
const commit = (duel: Duel, limb: LimbId): DuelEvent[] => {
  infuse(duel, limb);
  duel.pressSlot(limb);
  return duel.releaseSlot();
};

/** On the right arm, clear of its crit band (at the centre). */
const RIGHT_ARM = LIMBS['right-arm'].angle - 8;
/** The right arm's crit band, at its centre. */
const RIGHT_ARM_CRIT = LIMBS['right-arm'].angle;
const LEFT_ARM = LIMBS['left-arm'].angle;
const LEFT_LEG = LIMBS['left-leg'].angle - 8;
const { tapCost, max: staminaMax } = PLAYER.stamina;

describe('the action button', () => {
  it('starts the fight with an empty gauge, as the ATB did', () => {
    const duel = new Duel({ ...rules(), player: PLAYER }, {}, () => 0);
    expect(duel.stamina).toBe(0);
    // a tap still goes off, into debt
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['exhausted', 'strike']);
    expect(duel.stamina).toBe(-tapCost);
  });

  it('taps into debt without the stamina for it, exhausted', () => {
    const duel = duelWith();
    duel.stamina = 0.5;
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['exhausted', 'strike']);
    expect(duel.exhausted).toBe(true);
    expect(duel.payment).toMatchObject({ from: 0.5, to: -0.5 });
  });

  it('does nothing while exhausted, until the gauge climbs back to zero', () => {
    const duel = duelWith();
    duel.stamina = -0.5;
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['short']);
    expect(duel.enemyHealth).toBe(100);
    run(duel, 1300);
    expect(duel.exhausted).toBe(false);
    expect(kinds(tap(duel, RIGHT_ARM))).toContain('strike');
  });

  it('strikes a limb with a tap, for stamina and mana', () => {
    const duel = duelWith();
    const [strike] = tap(duel, RIGHT_ARM);
    expect(strike).toMatchObject({ kind: 'strike', limb: 'right-arm', crit: false, damage: PLAYER.damage, mana: PLAYER.mana.hit });
    expect(duel.enemyHealth).toBe(100 - PLAYER.damage);
    expect(duel.stamina).toBe(staminaMax - tapCost);
    expect(duel.mana).toBe(PLAYER.mana.hit);
  });

  it('crits in the small band at the centre of a limb', () => {
    const duel = duelWith();
    const [strike] = tap(duel, RIGHT_ARM_CRIT);
    expect(strike).toMatchObject({ kind: 'strike', crit: true, damage: PLAYER.critDamage, mana: PLAYER.mana.crit });
  });

  it('misses between limbs, still paying stamina, for no mana', () => {
    const duel = duelWith();
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.stamina).toBe(staminaMax - tapCost);
    expect(duel.mana).toBe(0);
  });

  it('gets a tap back about every 2.5s, like an ATB bar', () => {
    const duel = duelWith();
    // set directly, so there's no pause since the last spend
    duel.stamina = 0;
    run(duel, 2500);
    expect(duel.stamina).toBeCloseTo(tapCost, 0);
  });

  it('blocks when held, without striking, draining stamina', () => {
    const duel = duelWith();
    duel.pressButton(RIGHT_ARM);
    expect(kinds(run(duel, PLAYER.holdMs + 50))).toContain('block');
    expect(duel.blocking).toBe(true);
    expect(duel.releaseButton(RIGHT_ARM)).toEqual([]);
    expect(duel.enemyHealth).toBe(100);
    expect(duel.stamina).toBeLessThan(staminaMax);
  });

  it('guard-breaks when a block runs out of stamina', () => {
    const duel = duelWith();
    duel.stamina = 0.1;
    duel.pressButton(0);
    expect(kinds(run(duel, 1000))).toContain('guard-break');
    expect(duel.stunned).toBe(true);
    expect(duel.pressButton(0)).toEqual([]);
  });
});

describe('enemy attacks', () => {
  /** A duel with the first attack on the ring. */
  const withAttack = (def = enemy()): Duel => {
    const duel = duelWith(def);
    const events = run(duel, 1500);
    expect(kinds(events)).toEqual(expect.arrayContaining(['announce', 'hits']));
    return duel;
  };

  it('come in a rotation', () => {
    const duel = duelWith();
    // an attack a round, 5s rests: at 1s, 7.5s, 14s
    const names = run(duel, 16000).flatMap((e) => (e.kind === 'announce' ? [e.attack.name] : []));
    expect(names.slice(0, 3)).toEqual(['Poke', 'Prod', 'Poke']);
  });

  it('takes HP straight off when it lands', () => {
    const duel = withAttack();
    const events = run(duel, 1000);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ damage: 10, blocked: false });
    expect(duel.health).toBe(PLAYER.health - 10);
  });

  it('costs stamina instead of HP while blocking', () => {
    const duel = withAttack();
    duel.pressButton(0);
    const events = run(duel, 1000);
    const hurt = events.find((e) => e.kind === 'hurt');
    expect(hurt).toMatchObject({ damage: 0, blocked: true, stamina: 10 * PLAYER.stamina.blockPerDamage });
    expect(duel.health).toBe(PLAYER.health);
    expect(kinds(events)).not.toContain('guard-break');
    expect(duel.blocking).toBe(true);
  });

  it('blocks a blow it can\'t afford in full, into debt: exhausted, the block dropped', () => {
    const duel = withAttack(enemy((def) => (def.attacks[0].hits[0].damage = 30)));
    duel.pressButton(0);
    run(duel, 950);
    duel.stamina = 1;
    const events = run(duel, 50);
    // a bar per 5 damage: 30 costs 6
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true, damage: 0, stamina: 30 * PLAYER.stamina.blockPerDamage });
    expect(kinds(events)).toContain('exhausted');
    expect(duel.health).toBe(PLAYER.health);
    expect(duel.stamina).toBeCloseTo(1 - 30 * PLAYER.stamina.blockPerDamage, 1);
    expect(duel.blocking).toBe(false);
    expect(duel.stunned).toBe(false);
  });

  it('lands twice as hard while exhausted', () => {
    const duel = withAttack();
    duel.stamina = -1;
    const hurt = run(duel, 1000).find((e) => e.kind === 'hurt');
    expect(hurt).toMatchObject({ damage: 20, exhausted: true });
  });

  it('clashes with a tap in its arc: both cancelled, mana gained', () => {
    const duel = withAttack();
    expect(tap(duel, LEFT_ARM)[0]).toMatchObject({ kind: 'clash', mana: PLAYER.mana.clash });
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
    expect(duel.enemyHealth).toBe(100);
  });

  it("can't be clashed by a light tap when it's heavy", () => {
    const duel = withAttack(enemy((def) => (def.attacks[0].hits[0].weight = 'heavy')));
    expect(kinds(tap(duel, LEFT_ARM))).toEqual(['too-heavy']);
    expect(kinds(run(duel, 1000))).toContain('hurt');
  });

  it('lets a tap still waiting to be told from a hold go off before the blow lands', () => {
    const duel = withAttack();
    run(duel, 950);
    duel.pressButton(LEFT_ARM);
    const events = run(duel, 100);
    expect(kinds(events)).toContain('clash');
    expect(kinds(events)).not.toContain('hurt');
  });
});

describe('techniques', () => {
  it('fill from the pool while held', () => {
    const duel = duelWith();
    duel.mana = PLAYER.mana.max;
    duel.pressSlot('right-arm');
    expect(kinds(run(duel, 1000))).toContain('infused');
    duel.releaseSlot();
    expect(duel.isFull('right-arm')).toBe(true);
    expect(duel.mana).toBeCloseTo(PLAYER.mana.max - PLAYER.mana.slotCost);
  });

  it('only exist on the quadrants the loadout fills', () => {
    const duel = new Duel({ ...rules(), techniques: [LOADOUT[0]] }, {}, () => 0);
    expect(duel.pressSlot('left-arm')).toEqual([]);
    expect(duel.heldSlot).toBeNull();
  });

  it('commit with a tap once infused; the next tap uses it, then it cools down, still infused', () => {
    const duel = duelWith();
    expect(kinds(commit(duel, 'left-arm'))).toEqual(['commit']);
    expect(duel.committed).toBe('left-arm');
    run(duel, 1500);
    expect(duel.hits).toHaveLength(1);
    const [parry] = tap(duel, LEFT_ARM);
    expect(parry.kind).toBe('parry');
    expect(duel.committed).toBeNull();
    expect(duel.canCommit('left-arm')).toBe(false);
    run(duel, LOADOUT[1].cooldownMs);
    expect(duel.canCommit('left-arm')).toBe(true);
    expect(duel.isFull('left-arm')).toBe(true);
  });

  it('a parry deals nothing, and one that lands gives its stamina back', () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    run(duel, 1500);
    // it costs two bars, and gives both back
    expect(tap(duel, LEFT_ARM)[0]).toMatchObject({ kind: 'parry', stamina: 2 });
    expect(duel.stamina).toBe(staminaMax);
    expect(duel.enemyHealth).toBe(100);
  });

  it("a parry that misses doesn't give its stamina back", () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.stamina).toBe(staminaMax - 2);
    expect(duel.committed).toBeNull();
  });

  it('a committed parry spins the indicator faster, until it is used', () => {
    const duel = duelWith();
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    commit(duel, 'left-arm');
    expect(duel.indicatorSpeed).toBe(280);
    run(duel, 500);
    expect(duel.indicator).toBeCloseTo(140);
    tap(duel, 0);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });

  it('a parry cancels a heavy attack', () => {
    const duel = duelWith(enemy((def) => (def.attacks[0].hits[0].weight = 'heavy')));
    commit(duel, 'left-arm');
    run(duel, 1500);
    expect(tap(duel, LEFT_ARM)[0].kind).toBe('parry');
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('a charge builds while held and lands heavy where it is let go', () => {
    const duel = duelWith();
    commit(duel, 'right-arm');
    expect(kinds(duel.pressButton(0))).toEqual(['charge']);
    run(duel, 1200);
    expect(duel.charge).toBe(1);
    const [strike] = duel.releaseButton(LIMBS['right-leg'].angle - 8);
    expect(strike).toMatchObject({ kind: 'strike', heavy: true, damage: 30 });
    expect(duel.committed).toBeNull();
  });

  it('a charge builds exponentially, and speeds the indicator up as it does', () => {
    const duel = duelWith();
    commit(duel, 'right-arm');
    duel.pressButton(0);
    run(duel, 600);
    // halfway through the charge: far less than halfway in damage and speed
    expect(duel.indicatorSpeed).toBeGreaterThan(PLAYER.indicatorSpeed);
    expect(duel.indicatorSpeed).toBeLessThan((PLAYER.indicatorSpeed + 360) / 2);
    const [strike] = duel.releaseButton(LIMBS['right-leg'].angle - 8);
    expect(strike).toMatchObject({ kind: 'strike', heavy: true });
    expect(strike.kind === 'strike' && strike.damage).toBeLessThan(18);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });

  it('a charge clashes a heavy attack', () => {
    const duel = duelWith(enemy((def) => (def.attacks[0].hits[0].weight = 'heavy')));
    commit(duel, 'right-arm');
    run(duel, 1500);
    duel.pressButton(0);
    run(duel, 300);
    expect(duel.releaseButton(LEFT_ARM)[0]).toMatchObject({ kind: 'clash', heavy: true });
  });

  it('an evade in an attack\'s arc makes that blow miss, whatever its weight, for nothing back', () => {
    const duel = duelWith(enemy((def) => (def.attacks[0].hits[0].weight = 'heavy')));
    commit(duel, 'left-leg');
    expect(duel.indicatorSpeed).toBe(200);
    run(duel, 1500);
    expect(tap(duel, LEFT_ARM)[0]).toMatchObject({ kind: 'evade' });
    // it costs nothing
    expect(duel.stamina).toBe(staminaMax);
    expect(duel.mana).toBe(0);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('an evade outside any arc is a miss, and still used', () => {
    const duel = duelWith();
    commit(duel, 'left-leg');
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.canCommit('left-leg')).toBe(false);
  });

  it('a flurry lands on a limb, slows the indicator, and hits again free on every tap in that zone', () => {
    const duel = duelWith();
    commit(duel, 'right-leg');
    const legStart = LIMBS['right-arm'].angle - 10;
    expect(tap(duel, legStart)[0]).toMatchObject({ kind: 'strike', limb: 'right-arm', damage: 3, mana: PLAYER.mana.hit });
    expect(duel.flurry).toEqual({ zone: 'right-arm', from: 'right-leg' });
    expect(duel.indicatorSpeed).toBe(30);
    const stamina = duel.stamina;
    const mana = duel.mana;
    for (let i = 0; i < 5; i++) expect(tap(duel, legStart + i)[0]).toMatchObject({ kind: 'strike', limb: 'right-arm', mana: 0 });
    expect(duel.stamina).toBe(stamina);
    expect(duel.mana).toBe(mana);
    expect(duel.enemyHealth).toBe(100 - 6 * 3);
  });

  it('a flurry ends when the indicator leaves the zone, then cools down', () => {
    const duel = duelWith();
    commit(duel, 'right-leg');
    duel.indicator = LIMBS['right-arm'].angle;
    tap(duel, duel.indicator);
    expect(duel.flurry).not.toBeNull();
    // 11° to the zone's edge at 30°/s
    const events = run(duel, 500);
    expect(kinds(events)).toContain('flurry-end');
    expect(duel.flurry).toBeNull();
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    expect(duel.canCommit('right-leg')).toBe(false);
    run(duel, LOADOUT[3].cooldownMs);
    expect(duel.canCommit('right-leg')).toBe(true);
  });

  it('a flurry that misses is used up', () => {
    const duel = duelWith();
    commit(duel, 'right-leg');
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.flurry).toBeNull();
    expect(duel.canCommit('right-leg')).toBe(false);
  });

  it('a sweep clears the ring', () => {
    const sweep: TechniqueDef = { name: 'Sweep', limb: 'left-leg', cooldownMs: 25000, effect: { kind: 'sweep' } };
    const duel = new Duel({ ...rules(), techniques: [sweep] }, {}, () => 0);
    commit(duel, 'left-leg');
    run(duel, 1500);
    expect(tap(duel, 0)[0]).toMatchObject({ kind: 'sweep', hits: [expect.anything()] });
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('shatter when a full one is held long enough: HP healed, mana lost, slot locked', () => {
    const duel = duelWith();
    infuse(duel, 'left-leg');
    duel.health = 10;
    duel.pressSlot('left-leg');
    const shatter = run(duel, PLAYER.mana.shatterMs).find((e) => e.kind === 'shatter');
    expect(shatter).toMatchObject({ limb: 'left-leg', healed: PLAYER.shatterHeal });
    expect(duel.health).toBe(10 + PLAYER.shatterHeal);
    expect(duel.isFull('left-leg')).toBe(false);
    duel.releaseSlot();
    expect(kinds(duel.pressSlot('left-leg'))).toEqual(['slot-locked']);
    run(duel, PLAYER.mana.lockoutMs);
    expect(duel.pressSlot('left-leg')).toEqual([]);
  });

  it('switch: committing another puts the one given up on cooldown', () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    expect(commit(duel, 'left-leg')[0]).toMatchObject({ kind: 'commit', limb: 'left-leg', switchedFrom: 'left-arm' });
    expect(duel.committed).toBe('left-leg');
    expect(duel.indicatorSpeed).toBe(200);
    expect(duel.canCommit('left-arm')).toBe(false);
    run(duel, LOADOUT[1].cooldownMs);
    expect(duel.canCommit('left-arm')).toBe(true);
  });

  it('unselect when the committed one is tapped again, going on cooldown', () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    expect(commit(duel, 'left-arm')).toEqual([{ kind: 'uncommit', limb: 'left-arm' }]);
    expect(duel.committed).toBeNull();
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    expect(duel.canCommit('left-arm')).toBe(false);
    run(duel, LOADOUT[1].cooldownMs);
    expect(duel.canCommit('left-arm')).toBe(true);
  });

  it("can't block while one is committed: holding does only what the technique says", () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    duel.pressButton(0);
    expect(kinds(run(duel, 300))).not.toContain('block');
    expect(duel.blocking).toBe(false);
    // let go after a hold: nothing, and the parry is still on the button
    expect(duel.releaseButton(0)).toEqual([]);
    expect(duel.committed).toBe('left-arm');
  });

  it("can't switch to one cooling down, or mid-charge", () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    commit(duel, 'left-leg');
    // the parry is cooling down from the switch
    expect(commit(duel, 'left-arm')).toEqual([]);
    expect(duel.committed).toBe('left-leg');
    commit(duel, 'right-arm');
    duel.pressButton(0);
    run(duel, 300);
    expect(commit(duel, 'right-leg')).toEqual([]);
    expect(duel.committed).toBe('right-arm');
  });

  it("don't commit when held long", () => {
    const duel = duelWith();
    infuse(duel, 'left-arm');
    duel.pressSlot('left-arm');
    run(duel, 300);
    expect(duel.releaseSlot()).toEqual([]);
    expect(duel.committed).toBeNull();
  });

  it('heal no higher than the most HP', () => {
    const duel = duelWith();
    infuse(duel, 'left-leg');
    duel.health = PLAYER.health - 5;
    duel.pressSlot('left-leg');
    expect(run(duel, PLAYER.mana.shatterMs).find((e) => e.kind === 'shatter')).toMatchObject({ healed: 5 });
    expect(duel.health).toBe(PLAYER.health);
  });

  it("aren't shattered by the hold that filled them", () => {
    const duel = duelWith();
    duel.mana = PLAYER.mana.max;
    duel.pressSlot('left-leg');
    run(duel, 3000);
    expect(duel.isFull('left-leg')).toBe(true);
  });
});

describe('the enemy escalating', () => {
  it('fills a technique on its script, then casts it once the ring is clear', () => {
    const duel = duelWith(wardAtStart());
    run(duel, 1000);
    expect(duel.enemyTechniqueFill(0)).toBeCloseTo(0.5);
    // full at 2s, but the opening attack is on the ring until 2.5s
    expect(kinds(run(duel, 1000))).not.toContain('cast');
    const cast = run(duel, 550).find((e) => e.kind === 'cast');
    expect(cast).toMatchObject({ name: 'Ward', limb: 'left-arm', pose: null });
    expect(duel.isWarded('right-arm')).toBe(false);
    expect(run(duel, 500).find((e) => e.kind === 'enemy-online')).toMatchObject({ name: 'Ward' });
    expect(duel.isWarded('right-arm')).toBe(true);
  });

  it('strikes its pose while casting', () => {
    const duel = duelWith(enemy((def) => Object.assign(def.techniques[0], { startsAt: 0, pose: 'thief-pose' })));
    const cast = run(duel, 3000).find((e) => e.kind === 'cast');
    expect(cast).toMatchObject({ pose: 'thief-pose' });
  });

  it("doesn't attack while casting", () => {
    // no opening attack in the way: the cast comes first, at 2s
    const duel = duelWith(enemy((def) => {
      Object.assign(def.techniques[0], { startsAt: 0 });
      def.openingMs = [2100, 2100];
    }));
    const events = run(duel, 2500);
    expect(kinds(events)).toContain('cast');
    expect(kinds(events)).not.toContain('announce');
  });

  it('a ward makes a limb take no damage', () => {
    const duel = duelWith(wardAtStart());
    run(duel, 3100);
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['warded']);
    expect(duel.enemyHealth).toBe(100);
  });

  it('breaks a technique with enough damage to its limb, and fills it again later', () => {
    // on the left leg, clear of the opening attack on the left arm
    const duel = duelWith(wardAtStart('left-leg'));
    run(duel, 3100);
    expect(duel.isWarded('right-arm')).toBe(true);
    duel.stamina = staminaMax;
    // 4 a tap: it breaks at 10, on the third
    expect(kinds(tap(duel, LEFT_LEG))).toEqual(['strike']);
    expect(kinds(tap(duel, LEFT_LEG))).toEqual(['strike']);
    const events = tap(duel, LEFT_LEG);
    expect(events.find((e) => e.kind === 'enemy-broken')).toMatchObject({ name: 'Ward' });
    expect(duel.isWarded('right-arm')).toBe(false);
    duel.stamina = staminaMax;
    expect(tap(duel, RIGHT_ARM)[0].kind).toBe('strike');
    // refills after 1s, over 2s, then is cast again
    run(duel, 1000 + 2000 + 600);
    expect(duel.isWarded('right-arm')).toBe(true);
  });

  it('weaves a signature attack in whenever it comes off cooldown', () => {
    const duel = duelWith(withSignature());
    // attacks at 1s, 7.5s, 14s, 20.5s: the opening Poke, the swing (cast at 2.5s, ready at once), the
    // rotation while it cools down (12s from 7.5s), then the swing again
    const names = run(duel, 22000).flatMap((e) => (e.kind === 'announce' ? [e.attack.name] : []));
    expect(names).toEqual(['Poke', 'Big Swing', 'Prod', 'Big Swing']);
  });

  it('shows a signature attack cooling down after it is used', () => {
    const duel = duelWith(withSignature());
    run(duel, 8000);
    expect(duel.enemySignatureCooldown(0)).toBeGreaterThan(0.9);
    run(duel, 12000);
    expect(duel.enemySignatureCooldown(0)).toBe(0);
  });

  it('thorns hurt while the button is held', () => {
    const duel = duelWith(enemy((def) => {
      def.techniques[0].startsAt = 0;
      def.techniques[0].effect = { kind: 'thorns', damagePerSecond: 10 };
    }));
    run(duel, 3100);
    duel.pressButton(0);
    run(duel, 600);
    expect(duel.health).toBeLessThan(PLAYER.health);
  });
});

describe('the end', () => {
  it('is won when the enemy is down', () => {
    const duel = duelWith(enemy((def) => (def.health = PLAYER.damage)));
    const events = tap(duel, RIGHT_ARM);
    expect(events.at(-1)).toEqual({ kind: 'end', result: 'won' });
  });

  it('is lost when a blow takes the last HP', () => {
    const duel = duelWith(enemy(), { health: 5 });
    expect(run(duel, 2600).at(-1)).toEqual({ kind: 'end', result: 'lost' });
    expect(duel.health).toBe(0);
  });

  it('starts an ambush with mana', () => {
    expect(duelWith(enemy(), { ambush: 'you' }).mana).toBe(PLAYER.ambushMana);
  });
});
