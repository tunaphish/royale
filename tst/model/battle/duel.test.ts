import { describe, expect, it } from 'vitest';
import { Duel, type DuelEvent } from '../../../src/model/battle/duel';
import { scriptOrder } from '../../../src/model/battle/enemy';
import { LIMBS, PLAYER } from '../../../src/data/battle';
import { LIMB_ORDER, type DuelRules, type EnemyDef, type LimbId, type TechniqueDef } from '../../../src/model/battle/types';

/** Every kind of technique, so the rules are tested beyond the demo's loadout. Sweep shares the left leg's quadrant in `withSweep`. */
const LOADOUT: TechniqueDef[] = [
  { name: 'Charge', limb: 'right-arm', cost: 1, uses: { kind: 'once' }, hold: { kind: 'charge', chargeMs: 1200, damage: 12, maxDamage: 30, critBonus: 12, clashFactor: 1, maxIndicatorSpeed: 360 } },
  { name: 'Parry', limb: 'left-arm', cost: 2, uses: { kind: 'once' }, indicatorSpeed: 280, tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' } },
  { name: 'Evade', limb: 'left-leg', cost: 0, uses: { kind: 'once' }, indicatorSpeed: 200, tap: { kind: 'answer', all: false, refund: 'crit', look: 'evade' } },
  { name: 'Flurry', limb: 'right-leg', cost: 1, uses: { kind: 'zone', indicatorSpeed: 30 }, tap: { kind: 'blow', blow: { damage: 3, critDamage: 6, clashFactor: 0 } } },
];

/**
 * A small enemy, on the real player tuning: two light attacks in rotation, and
 * a ward on its left arm (covering the right arm), cast when its technique
 * timer fills: late, at a minute (`wardAtStart` fills it at 2s). With `random` at 0 its first attack is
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
    techniqueMs: 60000,
    music: 'knight',
    attacks: [
      { name: 'Poke', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }] },
      { name: 'Prod', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }] },
    ],
    techniques: [
      { name: 'Ward', icon: '🛡️', limb: 'left-arm', breakDamage: 10, effect: { kind: 'ward', limbs: ['right-arm'] } },
    ],
  };
  change(def);
  return def;
};

/** The fixture with a signature attack, Big Swing (heavy, 30 damage, 12s cooldown), its timer full at 2s, on the right leg. */
const withSignature = (): EnemyDef => enemy((def) => {
  def.techniqueMs = 2000;
  def.techniques[0] = {
    name: 'Big Swing', icon: '🪓', limb: 'right-leg', breakDamage: 50,
    effect: { kind: 'attack', cooldownMs: 12000, attack: { name: 'Big Swing', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 30 }] } },
  };
});

/** The fixture with its technique timer full at 2s, the ward on `limb` (the left arm if left out). */
const wardAtStart = (limb: LimbId = 'left-arm'): EnemyDef => enemy((def) => {
  def.techniqueMs = 2000;
  def.techniques[0].limb = limb;
});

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

/** Enables a technique at once, without waiting for the timer. */
const infuse = (duel: Duel, limb: LimbId): void => {
  duel.enabled[limb] = true;
};

/** Enables a technique and commits it to the button. */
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
/** In the opening poke's arc (30° wide, on the left arm), clear of its crit zone (the middle half). */
const POKE_EDGE = LIMBS['left-arm'].angle + 10;
const { tapCost, max: staminaMax } = PLAYER.stamina;
/** The base action's blow: a plain tap. */
const TAP = (PLAYER.action.tap as Extract<NonNullable<typeof PLAYER.action.tap>, { kind: 'blow' }>).blow;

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
    expect(duel.enemy.health).toBe(100);
    run(duel, 1300);
    expect(duel.exhausted).toBe(false);
    expect(kinds(tap(duel, RIGHT_ARM))).toContain('strike');
  });

  it('strikes a limb with a tap, for stamina', () => {
    const duel = duelWith();
    const [strike] = tap(duel, RIGHT_ARM);
    expect(strike).toMatchObject({ kind: 'strike', limb: 'right-arm', crit: false, damage: TAP.damage });
    expect(duel.enemy.health).toBe(100 - TAP.damage);
    expect(duel.stamina).toBe(staminaMax - tapCost);
  });

  it('crits in the small band at the centre of a limb', () => {
    const duel = duelWith();
    const [strike] = tap(duel, RIGHT_ARM_CRIT);
    expect(strike).toMatchObject({ kind: 'strike', crit: true, damage: TAP.critDamage });
  });

  it('misses between limbs, still paying stamina', () => {
    const duel = duelWith();
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.stamina).toBe(staminaMax - tapCost);
  });

  it('gets a tap back about every 2.5s, like an ATB bar', () => {
    const duel = duelWith();
    // set directly, so there's no pause since the last spend
    duel.stamina = 0;
    run(duel, 2500);
    expect(duel.stamina).toBeCloseTo(tapCost, 0);
  });

  it('blocks when held, without striking', () => {
    const duel = duelWith();
    duel.pressButton(RIGHT_ARM);
    expect(kinds(run(duel, PLAYER.holdMs + 50))).toContain('guard');
    expect(duel.guarding).toBe(true);
    expect(duel.releaseButton(RIGHT_ARM)).toEqual([]);
    expect(duel.enemy.health).toBe(100);
  });

  it("can't block while exhausted", () => {
    const duel = duelWith();
    duel.stamina = -0.5;
    duel.pressButton(0);
    expect(kinds(run(duel, 300))).toContain('short');
    expect(duel.guarding).toBe(false);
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

  it('blocking costs progress: the unlock timer drains while held, and more for each blow blocked', () => {
    const { guardDrain } = PLAYER.skill;
    const duel = duelWith();
    duel.skill = 10000;
    duel.pressButton(0);
    // held from 150ms: the timer stops filling, and drains
    run(duel, 500);
    expect(duel.skill).toBeLessThan(10000);
    const held = duelWith();
    run(held, 1500);
    held.skill = 10000;
    held.pressButton(0);
    const events = run(held, 1000);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true });
    // about a second held and one blow blocked: more than the blow's worth came off
    expect(held.skill).toBeLessThan(10000 - guardDrain.perBlow);
  });

  it("blocking doesn't drain stamina while held", () => {
    const duel = duelWith();
    duel.pressButton(0);
    run(duel, 1000);
    expect(duel.stamina).toBe(staminaMax);
  });

  it('costs stamina instead of HP while blocking', () => {
    const duel = withAttack();
    duel.pressButton(0);
    const events = run(duel, 1000);
    const hurt = events.find((e) => e.kind === 'hurt');
    expect(hurt).toMatchObject({ damage: 0, blocked: true, stamina: 10 * PLAYER.stamina.perDamage });
    expect(duel.health).toBe(PLAYER.health);
    expect(duel.guarding).toBe(true);
  });

  it('blocks a blow it can\'t afford in full, into debt: exhausted, the block dropped', () => {
    const duel = withAttack(enemy((def) => (def.attacks[0].hits[0].damage = 30)));
    duel.pressButton(0);
    run(duel, 950);
    duel.stamina = 1;
    const events = run(duel, 50);
    // a bar per 5 damage: 30 costs 6
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true, damage: 0, stamina: 30 * PLAYER.stamina.perDamage });
    expect(kinds(events)).toContain('exhausted');
    expect(duel.health).toBe(PLAYER.health);
    expect(duel.stamina).toBeCloseTo(1 - 30 * PLAYER.stamina.perDamage, 1);
    expect(duel.guarding).toBe(false);
  });

  it('lands twice as hard while exhausted', () => {
    const duel = withAttack();
    duel.stamina = -1;
    const hurt = run(duel, 1000).find((e) => e.kind === 'hurt');
    expect(hurt).toMatchObject({ damage: 20, exhausted: true });
  });

  it('clashes with a tap in its arc: the attack cancelled, what the tap didn\'t cover spilled over as stamina', () => {
    const { perDamage } = PLAYER.stamina;
    const duel = withAttack();
    const before = duel.stamina;
    // a tap (4) into a 10: 6 spills over, at a bar per 10
    expect(tap(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'clash', crit: false, spill: (10 - TAP.damage) * perDamage });
    expect(duel.stamina).toBeCloseTo(before - tapCost - (10 - TAP.damage) * perDamage);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
    expect(duel.health).toBe(PLAYER.health);
    expect(duel.enemy.health).toBe(100);
  });

  it('crits in the middle of an attack\'s arc: a crit clash spills nothing, however big the attack', () => {
    const duel = withAttack(enemy((def) => (def.attacks[0].hits[0].damage = 30)));
    const before = duel.stamina;
    expect(tap(duel, LEFT_ARM)[0]).toMatchObject({ kind: 'clash', crit: true, spill: 0 });
    // only the tap's own bar
    expect(duel.stamina).toBe(before - tapCost);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('clashes a big blow too, but it spills over more, into debt if need be', () => {
    const duel = withAttack(enemy((def) => (def.attacks[0].hits[0].damage = 30)));
    duel.stamina = 1;
    const events = tap(duel, POKE_EDGE);
    expect(events.find((e) => e.kind === 'clash')).toMatchObject({ spill: (30 - TAP.damage) * PLAYER.stamina.perDamage });
    expect(kinds(events)).toContain('exhausted');
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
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
  const { fillMs } = PLAYER.skill;
  const shatterMs = PLAYER.shatter.holdMs;

  it('can be enabled one at a time, each time the unlock timer fills', () => {
    // no attacks: the waits are long
    const duel = duelWith(enemy((def) => (def.openingMs = [600000, 600000])));
    expect(duel.canEnable('right-arm')).toBe(false);
    duel.pressSlot('right-arm');
    expect(duel.releaseSlot()).toEqual([]);
    expect(kinds(run(duel, fillMs))).toContain('skill-ready');
    duel.pressSlot('right-arm');
    expect(duel.releaseSlot()).toEqual([{ kind: 'enabled', limb: 'right-arm' }]);
    expect(duel.isEnabled('right-arm')).toBe(true);
    // the timer starts over: no second one yet
    expect(duel.skillProgress).toBe(0);
    duel.pressSlot('left-arm');
    expect(duel.releaseSlot()).toEqual([]);
    run(duel, fillMs);
    duel.pressSlot('left-arm');
    expect(duel.releaseSlot()).toEqual([{ kind: 'enabled', limb: 'left-arm' }]);
  });

  it('fill sooner with good plays: hits, crits, clashes, parries, breaks', () => {
    const { bonus } = PLAYER.skill;
    const duel = duelWith();
    tap(duel, RIGHT_ARM);
    expect(duel.skill).toBe(bonus.hit);
    duel.stamina = staminaMax;
    tap(duel, RIGHT_ARM_CRIT);
    expect(duel.skill).toBe(bonus.hit + bonus.crit);
    // a miss is nothing
    tap(duel, 0);
    expect(duel.skill).toBe(bonus.hit + bonus.crit);
  });

  it('fill sooner with a clash or a parry that lands', () => {
    const { bonus } = PLAYER.skill;
    const duel = duelWith();
    run(duel, 1500);
    const before = duel.skill;
    tap(duel, LEFT_ARM);
    expect(duel.skill).toBe(before + bonus.clash);
    const parried = duelWith();
    commit(parried, 'left-arm');
    run(parried, 1500);
    const was = parried.skill;
    tap(parried, LEFT_ARM);
    expect(parried.skill).toBe(was + bonus.answer);
  });

  it("fill from a flurry's free hits too: every blow that lands counts", () => {
    const duel = duelWith();
    commit(duel, 'right-leg');
    tap(duel, LIMBS['right-arm'].angle - 10);
    const after = duel.skill;
    for (let i = 0; i < 5; i++) tap(duel, LIMBS['right-arm'].angle - 9 + i);
    expect(duel.skill).toBe(after + 5 * PLAYER.skill.bonus.hit);
  });

  it("don't stack unlocks: a full timer waits", () => {
    const duel = duelWith();
    run(duel, fillMs * 3);
    duel.pressSlot('right-arm');
    duel.releaseSlot();
    expect(duel.canEnable('left-arm')).toBe(false);
  });

  it('start with an unlock ready after an ambush', () => {
    expect(duelWith(enemy(), { ambush: 'you' }).skillReady).toBe(true);
    expect(duelWith().skillReady).toBe(false);
  });

  it('only exist on the quadrants the loadout fills', () => {
    const duel = new Duel({ ...rules(), techniques: [LOADOUT[0]] }, {}, () => 0);
    expect(duel.pressSlot('left-arm')).toEqual([]);
    expect(duel.heldSlot).toBeNull();
  });

  it('commit with a tap once enabled; the next tap uses it, and it can be committed again at once', () => {
    const duel = duelWith();
    expect(kinds(commit(duel, 'left-arm'))).toEqual(['commit']);
    expect(duel.committed?.limb).toBe('left-arm');
    run(duel, 1500);
    expect(duel.hits).toHaveLength(1);
    const [parry] = tap(duel, LEFT_ARM);
    expect(parry.kind).toBe('answer');
    expect(duel.committed).toBeNull();
    // no cooldown: only the stamina to commit it again
    expect(duel.canCommit('left-arm')).toBe(true);
    expect(duel.isEnabled('left-arm')).toBe(true);
  });

  it('are paid for on commit: using one then costs nothing more', () => {
    const duel = duelWith();
    expect(kinds(commit(duel, 'left-arm'))).toEqual(['commit']);
    // the parry costs two bars
    expect(duel.stamina).toBe(staminaMax - 2);
    expect(duel.payment).toMatchObject({ from: staminaMax, to: staminaMax - 2 });
    tap(duel, 0);
    expect(duel.stamina).toBe(staminaMax - 2);
  });

  it('pay again to switch, and refund nothing when given up', () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    commit(duel, 'right-arm');
    // two for the parry, one for the charge
    expect(duel.stamina).toBe(staminaMax - 3);
    commit(duel, 'right-arm');
    expect(duel.committed).toBeNull();
    expect(duel.stamina).toBe(staminaMax - 3);
  });

  it('can be committed into debt, but not while exhausted; one committed still goes off exhausted', () => {
    const duel = duelWith();
    duel.stamina = 1;
    expect(kinds(commit(duel, 'left-arm'))).toEqual(['commit', 'exhausted']);
    expect(duel.stamina).toBe(-1);
    // exhausted: nothing more can be committed
    expect(duel.canCommit('left-leg')).toBe(false);
    run(duel, 1500);
    expect(tap(duel, LEFT_ARM)[0].kind).toBe('answer');
  });

  it('a plain tap still pays, and still can\'t go off exhausted', () => {
    const duel = duelWith();
    duel.stamina = -0.5;
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['short']);
  });

  it('a charge doesn\'t drain stamina while held: it was paid for on commit', () => {
    const duel = duelWith();
    commit(duel, 'right-arm');
    const paid = duel.stamina;
    duel.pressButton(0);
    run(duel, 1000);
    expect(duel.stamina).toBeGreaterThanOrEqual(paid);
    expect(duel.charge).not.toBeNull();
  });

  it('a parry deals nothing, and one that lands gives its stamina back', () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    run(duel, 1500);
    // it cost two bars on commit; landing gives them back, up to a full gauge
    expect(tap(duel, LEFT_ARM)[0]).toMatchObject({ kind: 'answer', look: 'parry' });
    expect(duel.stamina).toBe(staminaMax);
    expect(duel.enemy.health).toBe(100);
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

  it('a parry cancels a big attack outright', () => {
    const duel = duelWith(enemy((def) => (def.attacks[0].hits[0].damage = 30)));
    commit(duel, 'left-arm');
    run(duel, 1500);
    expect(tap(duel, LEFT_ARM)[0].kind).toBe('answer');
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('a charge builds while held and lands heavy where it is let go', () => {
    const duel = duelWith();
    commit(duel, 'right-arm');
    expect(kinds(duel.pressButton(0))).toEqual(['charge']);
    run(duel, 1200);
    expect(duel.charge).toBe(1);
    const [strike] = duel.releaseButton(LIMBS['right-leg'].angle - 8);
    expect(strike).toMatchObject({ kind: 'strike', charged: true, damage: 30 });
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
    expect(strike).toMatchObject({ kind: 'strike', charged: true });
    expect(strike.kind === 'strike' && strike.damage).toBeLessThan(18);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });

  it('a full charge clashes a big attack with nothing spilling over', () => {
    const duel = duelWith(enemy((def) => {
      def.attacks[0].hits[0] = { offset: 0, width: 30, windupMs: 3000, damage: 30 };
    }));
    commit(duel, 'right-arm');
    run(duel, 1500);
    duel.pressButton(0);
    run(duel, 1200);
    expect(duel.releaseButton(LEFT_ARM)[0]).toMatchObject({ kind: 'clash', spill: 0 });
  });

  it('an evade in an attack\'s arc makes that blow miss, however hard it hits, for nothing back', () => {
    const duel = duelWith(enemy((def) => (def.attacks[0].hits[0].damage = 30)));
    commit(duel, 'left-leg');
    expect(duel.indicatorSpeed).toBe(200);
    run(duel, 1500);
    expect(tap(duel, LEFT_ARM)[0]).toMatchObject({ kind: 'answer', look: 'evade' });
    // it costs nothing
    expect(duel.stamina).toBe(staminaMax);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('an evade in an attack\'s crit zone gives its bar back', () => {
    const evade: TechniqueDef = { name: 'Evade', limb: 'left-leg', cost: 1, uses: { kind: 'once' }, indicatorSpeed: 200, tap: { kind: 'answer', all: false, refund: 'crit', look: 'evade' } };
    const duel = new Duel({ ...rules(), techniques: [evade] }, {}, () => 0);
    commit(duel, 'left-leg');
    expect(duel.stamina).toBe(staminaMax - 1);
    run(duel, 1500);
    const stamina = duel.stamina;
    expect(tap(duel, LEFT_ARM)[0]).toMatchObject({ kind: 'answer', look: 'evade', crit: true });
    expect(duel.stamina).toBeCloseTo(Math.min(staminaMax, stamina + 1));
    const edge = new Duel({ ...rules(), techniques: [evade] }, {}, () => 0);
    commit(edge, 'left-leg');
    run(edge, 1500);
    const was = edge.stamina;
    expect(tap(edge, POKE_EDGE)[0]).toMatchObject({ kind: 'answer', look: 'evade', crit: false });
    expect(edge.stamina).toBe(was);
  });

  it('an evade outside any arc is a miss, and still used', () => {
    const duel = duelWith();
    commit(duel, 'left-leg');
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.committed).toBeNull();
  });

  it('a flurry lands on a limb, slows the indicator, and hits again free on every tap in that zone', () => {
    const duel = duelWith();
    commit(duel, 'right-leg');
    const legStart = LIMBS['right-arm'].angle - 10;
    expect(tap(duel, legStart)[0]).toMatchObject({ kind: 'strike', limb: 'right-arm', damage: 3 });
    expect(duel.committed).toMatchObject({ limb: 'right-leg', zone: 'right-arm' });
    expect(duel.indicatorSpeed).toBe(30);
    const stamina = duel.stamina;
    for (let i = 0; i < 5; i++) expect(tap(duel, legStart + i)[0]).toMatchObject({ kind: 'strike', limb: 'right-arm' });
    expect(duel.stamina).toBe(stamina);
    expect(duel.enemy.health).toBe(100 - 6 * 3);
  });

  it('a flurry ends when the indicator leaves the zone', () => {
    const duel = duelWith();
    commit(duel, 'right-leg');
    duel.indicator = LIMBS['right-arm'].angle;
    tap(duel, duel.indicator);
    expect(duel.committed?.zone).toBe('right-arm');
    // 11° to the zone's edge at 30°/s
    const events = run(duel, 500);
    expect(kinds(events)).toContain('zone-end');
    expect(duel.committed).toBeNull();
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    expect(duel.canCommit('right-leg')).toBe(true);
  });

  it('a flurry that misses is used up', () => {
    const duel = duelWith();
    commit(duel, 'right-leg');
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.committed).toBeNull();
    expect(duel.committed).toBeNull();
  });

  /** A duel with only `def` in the loadout, on its own limb. */
  const duelWithOnly = (def: TechniqueDef, setup = {}, foe = enemy()): Duel => new Duel({ ...rules(foe), techniques: [def] }, setup, () => 0);

  it('a sunder hits light but counts triple toward breaking the limb\'s technique', () => {
    const sunder: TechniqueDef = { name: 'Sunder', limb: 'right-leg', cost: 1, uses: { kind: 'once' }, tap: { kind: 'blow', blow: { damage: 4, critDamage: 8, clashFactor: 0, breakMultiplier: 3 } } };
    // the ward (breaks at 10) on the left leg, online at 2.5s
    const duel = duelWithOnly(sunder, {}, wardAtStart('left-leg'));
    run(duel, 3100);
    commit(duel, 'right-leg');
    const events = tap(duel, LEFT_LEG);
    // 4 damage, 12 toward the break
    expect(events[0]).toMatchObject({ kind: 'strike', damage: 4 });
    expect(events.find((e) => e.kind === 'enemy-broken')).toMatchObject({ name: 'Ward' });
    expect(duel.enemy.health).toBe(96);
  });

  it('a deathblow slows the indicator, lands big on a crit, and misses anywhere else', () => {
    const deathblow: TechniqueDef = { name: 'Deathblow', limb: 'right-leg', cost: 1, uses: { kind: 'once' }, indicatorSpeed: 80, tap: { kind: 'blow', blow: { damage: 0, critDamage: 28, clashFactor: 0, critOnly: true } } };
    const duel = duelWithOnly(deathblow);
    commit(duel, 'right-leg');
    expect(duel.indicatorSpeed).toBe(80);
    expect(tap(duel, RIGHT_ARM_CRIT)[0]).toMatchObject({ kind: 'strike', crit: true, damage: 28 });
    const other = duelWithOnly(deathblow);
    commit(other, 'right-leg');
    expect(kinds(tap(other, RIGHT_ARM))).toEqual(['miss']);
  });

  /** Shield, as the loadout has it: a bar per 20 damage. */
  const SHIELD: TechniqueDef = { name: 'Shield', limb: 'left-arm', cost: 1, uses: { kind: 'once' }, hold: { kind: 'guard', cost: 0.5, drainsSkill: false, counter: false } };

  it('a shield is raised the moment the button goes down, and blocks a blow for half a block\'s stamina', () => {
    const duel = duelWithOnly(SHIELD);
    commit(duel, 'left-arm');
    expect(kinds(duel.pressButton(0))).toEqual(['guard']);
    expect(duel.guarding).toBe(true);
    const hurt = run(duel, 2600).find((e) => e.kind === 'hurt');
    expect(hurt).toMatchObject({ blocked: true, damage: 0, stamina: 10 * 0.05 });
    expect(duel.health).toBe(PLAYER.health);
  });

  it("a shield doesn't cost Skill: the timer keeps filling, and blows blocked take nothing off", () => {
    const duel = duelWithOnly(SHIELD);
    commit(duel, 'left-arm');
    duel.skill = 5000;
    duel.pressButton(0);
    run(duel, 2600);
    expect(duel.skill).toBeCloseTo(5000 + 2600, -1);
  });

  it('a shield ends when let go', () => {
    const duel = duelWithOnly(SHIELD);
    commit(duel, 'left-arm');
    duel.pressButton(0);
    run(duel, 500);
    expect(duel.releaseButton(0)).toEqual([]);
    expect(duel.committed).toBeNull();
    expect(duel.guarding).toBe(false);
  });

  it('a riposte blocks, and strikes back at the limb nearest each blow blocked; it ends when let go', () => {
    const riposte: TechniqueDef = { name: 'Riposte', limb: 'right-leg', cost: 1, uses: { kind: 'once' }, hold: { kind: 'guard', cost: 1, drainsSkill: true, counter: true } };
    const duel = duelWithOnly(riposte);
    commit(duel, 'right-leg');
    expect(kinds(duel.pressButton(0))).toEqual(['guard']);
    expect(duel.guarding).toBe(true);
    const events = run(duel, 2600);
    // the poke lands on the left arm: blocked, and struck back there for 10
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true, damage: 0 });
    expect(events.find((e) => e.kind === 'strike')).toMatchObject({ limb: 'left-arm', damage: 10 });
    expect(duel.enemy.health).toBe(90);
    expect(duel.releaseButton(0)).toEqual([]);
    expect(duel.committed).toBeNull();
    expect(duel.committed).toBeNull();
  });

  it('a triple strike gives three free taps for its commit: blows on limbs, or clashes at three times', () => {
    const triple: TechniqueDef = { name: 'Triple Strike', limb: 'right-leg', cost: 1, uses: { kind: 'taps', count: 3 }, tap: { kind: 'blow', blow: { damage: 3, critDamage: 6, clashFactor: 3 } } };
    const duel = duelWithOnly(triple);
    commit(duel, 'right-leg');
    expect(duel.committed?.usesLeft ?? 0).toBe(3);
    const paid = duel.stamina;
    expect(paid).toBe(staminaMax - tapCost);
    expect(tap(duel, RIGHT_ARM)[0]).toMatchObject({ kind: 'strike', damage: 3 });
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.committed?.usesLeft ?? 0).toBe(1);
    run(duel, 1500);
    // the last: into the poke (10), at 3 × 3 = 9, 1 spills over
    const clash = tap(duel, POKE_EDGE)[0];
    expect(clash).toMatchObject({ kind: 'clash' });
    expect(clash.kind === 'clash' && clash.spill).toBeCloseTo(0.1);
    // used up: unselected
    expect(duel.committed).toBeNull();
    expect(duel.committed?.usesLeft ?? 0).toBe(0);
  });

  it("a riposte's counters fill the Skill timer, as every blow that lands does", () => {
    const riposte: TechniqueDef = { name: 'Riposte', limb: 'right-leg', cost: 1, uses: { kind: 'once' }, hold: { kind: 'guard', cost: 1, drainsSkill: false, counter: true } };
    const duel = duelWithOnly(riposte);
    commit(duel, 'right-leg');
    duel.skill = 0;
    duel.pressButton(0);
    run(duel, 2600);
    // 2.6s of time, and the counter's hit
    expect(duel.skill).toBeCloseTo(2600 + PLAYER.skill.bonus.hit, -1);
  });

  it('a sweep clears the ring', () => {
    const sweep: TechniqueDef = { name: 'Sweep', limb: 'left-leg', cost: 2, uses: { kind: 'once' }, tap: { kind: 'answer', all: true, refund: 'never', look: 'sweep' } };
    const duel = new Duel({ ...rules(), techniques: [sweep] }, {}, () => 0);
    commit(duel, 'left-leg');
    run(duel, 1500);
    expect(tap(duel, 0)[0]).toMatchObject({ kind: 'answer', look: 'sweep', hits: [expect.anything()] });
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('shatter when an enabled one is held long enough: HP healed, disabled until the next unlock', () => {
    // no attacks in the way of the long wait for the next unlock
    const duel = duelWith(enemy((def) => (def.openingMs = [600000, 600000])));
    infuse(duel, 'left-leg');
    duel.health = 10;
    duel.pressSlot('left-leg');
    const shatter = run(duel, shatterMs).find((e) => e.kind === 'shatter');
    expect(shatter).toMatchObject({ limb: 'left-leg', healed: PLAYER.shatter.heal });
    expect(duel.health).toBe(10 + PLAYER.shatter.heal);
    expect(duel.isEnabled('left-leg')).toBe(false);
    duel.releaseSlot();
    // no lockout: it waits only for an unlock
    run(duel, fillMs);
    expect(duel.pressSlot('left-leg')).toEqual([]);
    expect(duel.releaseSlot()).toEqual([{ kind: 'enabled', limb: 'left-leg' }]);
  });

  it('switch: committing another drops the one given up', () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    expect(commit(duel, 'left-leg')[0]).toMatchObject({ kind: 'commit', limb: 'left-leg', switchedFrom: 'left-arm' });
    expect(duel.committed?.limb).toBe('left-leg');
    expect(duel.indicatorSpeed).toBe(200);
    expect(duel.canCommit('left-arm')).toBe(true);
  });

  it('unselect when the committed one is tapped again', () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    expect(commit(duel, 'left-arm')).toEqual([{ kind: 'uncommit', limb: 'left-arm' }]);
    expect(duel.committed).toBeNull();
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    expect(duel.canCommit('left-arm')).toBe(true);
  });

  it("can't block while one is committed: holding does only what the technique says", () => {
    const duel = duelWith();
    commit(duel, 'left-arm');
    duel.pressButton(0);
    expect(kinds(run(duel, 300))).not.toContain('guard');
    expect(duel.guarding).toBe(false);
    // let go after a hold: nothing, and the parry is still on the button
    expect(duel.releaseButton(0)).toEqual([]);
    expect(duel.committed?.limb).toBe('left-arm');
  });

  it("can't switch mid-charge", () => {
    const duel = duelWith();
    commit(duel, 'right-arm');
    duel.pressButton(0);
    run(duel, 300);
    expect(commit(duel, 'right-leg')).toEqual([]);
    expect(duel.committed?.limb).toBe('right-arm');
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
    expect(run(duel, shatterMs).find((e) => e.kind === 'shatter')).toMatchObject({ healed: 5 });
    expect(duel.health).toBe(PLAYER.health);
  });

  it('can be enabled again with an unlock ready right after a shatter', () => {
    const duel = duelWith(enemy(), { ambush: 'you' });
    infuse(duel, 'left-leg');
    duel.pressSlot('left-leg');
    run(duel, shatterMs);
    duel.releaseSlot();
    expect(duel.canEnable('left-leg')).toBe(true);
  });
});

describe('the enemy escalating', () => {
  it('casts its next technique when its timer fills, once the ring is clear', () => {
    const duel = duelWith(wardAtStart());
    run(duel, 1000);
    expect(duel.enemy.techniqueProgress).toBeCloseTo(0.5);
    // full at 2s, but the opening attack is on the ring until 2.5s
    expect(kinds(run(duel, 1000))).not.toContain('cast');
    const cast = run(duel, 550).find((e) => e.kind === 'cast');
    expect(cast).toMatchObject({ name: 'Ward', limb: 'left-arm', pose: null });
    expect(duel.isWarded('right-arm')).toBe(false);
    expect(run(duel, 500).find((e) => e.kind === 'enemy-online')).toMatchObject({ name: 'Ward' });
    expect(duel.isWarded('right-arm')).toBe(true);
  });

  it('strikes its pose while casting', () => {
    const duel = duelWith(enemy((def) => {
      def.techniqueMs = 2000;
      def.techniques[0].pose = 'thief-pose';
    }));
    const cast = run(duel, 3000).find((e) => e.kind === 'cast');
    expect(cast).toMatchObject({ pose: 'thief-pose' });
  });

  it("doesn't attack while casting", () => {
    // no opening attack in the way: the cast comes first, at 2s
    const duel = duelWith(enemy((def) => {
      def.techniqueMs = 2000;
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
    expect(duel.enemy.health).toBe(100);
  });

  it('breaks a technique with enough damage to its limb; it goes to the back of the queue, cast again on a later tick', () => {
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
    // the timer, reset at the cast (2.5s), is full again at 4.5s: cast again, online at 5s
    run(duel, 2000);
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
    expect(duel.enemy.signatureCooldown(0)).toBeGreaterThan(0.9);
    run(duel, 12000);
    expect(duel.enemy.signatureCooldown(0)).toBe(0);
  });

  it('casts one technique per tick of its timer, in its script\'s order', () => {
    const duel = duelWith(enemy((def) => {
      def.techniqueMs = 2000;
      def.openingMs = [600000, 600000];
      def.techniques.push(
        { name: 'Thorns', icon: '🌿', limb: 'right-leg', breakDamage: 10, effect: { kind: 'thorns', damagePerSecond: 1 } },
        { name: 'Haste', icon: '⚡', limb: 'left-leg', breakDamage: 10, effect: { kind: 'haste', multiplier: 0.8 } },
      );
    }));
    const casts: [string, number][] = [];
    for (let t = 0; t < 7000; t += 50) {
      for (const e of duel.tick(50)) if (e.kind === 'cast') casts.push([e.name, duel.clock]);
    }
    // a tick apart, not bunched: the timer restarts at each cast
    expect(casts).toEqual([['Ward', 2000], ['Thorns', 4000], ['Haste', 6000]]);
  });

  it('thorns hurt while the button is held', () => {
    const duel = duelWith(enemy((def) => {
      def.techniqueMs = 2000;
      def.techniques[0].effect = { kind: 'thorns', damagePerSecond: 10 };
    }));
    run(duel, 3100);
    duel.pressButton(0);
    run(duel, 600);
    expect(duel.health).toBeLessThan(PLAYER.health);
  });
});

describe("the knight's techniques", () => {
  /** The fixture with one technique, `effect`, on `limb`, its timer full at 2s: cast after the opening Poke lands (2.5s), online at 3s. */
  const withTechnique = (effect: EnemyDef['techniques'][number]['effect'], limb: LimbId = 'right-leg'): EnemyDef => enemy((def) => {
    def.techniqueMs = 2000;
    def.techniques[0] = { name: 'Test', icon: '?', limb, breakDamage: 10, effect };
  });
  const announced = (events: DuelEvent[]): string[] => events.flatMap((e) => (e.kind === 'announce' ? [e.attack.name] : []));

  it('armor covers limbs picked when it is cast, taking its reduction off every blow', () => {
    const duel = duelWith(withTechnique({ kind: 'armor', reduction: 3, limbs: 2 }));
    run(duel, 3100);
    const covered = duel.enemy.techniques[0].limbs;
    expect(covered).toHaveLength(2);
    const bare = LIMB_ORDER.find((limb) => !covered.includes(limb))!;
    expect(tap(duel, LIMBS[covered[0]].angle - 8)[0]).toMatchObject({ kind: 'strike', damage: TAP.damage - 3, armored: 3 });
    duel.stamina = staminaMax;
    expect(tap(duel, LIMBS[bare].angle - 8)[0]).toMatchObject({ kind: 'strike', damage: TAP.damage, armored: 0 });
    expect(duel.enemy.health).toBe(100 - (TAP.damage - 3) - TAP.damage);
  });

  it('armor counts toward breaking only what gets through', () => {
    const duel = duelWith(withTechnique({ kind: 'armor', reduction: 3, limbs: 4 }));
    run(duel, 3100);
    tap(duel, LIMBS['right-leg'].angle - 8);
    expect(duel.enemy.techniques[0].damage).toBe(TAP.damage - 3);
  });

  it('a super-armored attack can\'t be clashed: a tap goes through at half damage, and it still lands', () => {
    const foe = withSignature();
    const effect = foe.techniques[0].effect as Extract<EnemyDef['techniques'][number]['effect'], { kind: 'attack' }>;
    effect.attack.superArmor = 0.5;
    const duel = duelWith(foe);
    // Big Swing announced at 7.5s, on the ring (the left arm) at 8s, landing at 9s
    run(duel, 8100);
    duel.stamina = staminaMax;
    const events = tap(duel, LEFT_ARM + 5);
    expect(kinds(events)).toEqual(['strike']);
    expect(events[0]).toMatchObject({ damage: TAP.damage / 2, halved: true });
    expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 });
  });

  it('a super-armored attack can still be answered', () => {
    const foe = withSignature();
    (foe.techniques[0].effect as Extract<EnemyDef['techniques'][number]['effect'], { kind: 'attack' }>).attack.superArmor = 0.5;
    const duel = duelWith(foe);
    run(duel, 8100);
    commit(duel, 'left-leg');
    expect(kinds(tap(duel, LEFT_ARM + 5))).toEqual(['answer']);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  const VIGIL = { kind: 'stance', durationMs: 3000, cooldownMs: 14000, breakCharge: 1, counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] } } as const;

  it('a stance is taken in place of an attack, and parries blows with one counter at a time', () => {
    const duel = duelWith(withTechnique({ ...VIGIL, counter: { ...VIGIL.counter, hits: [...VIGIL.counter.hits] } }));
    // the rest after the opening Poke ends at 7.5s: the stance, announced, up from 8s to 11s
    const events = run(duel, 8100);
    expect(events.find((e) => e.kind === 'stance')).toMatchObject({ name: 'Test', from: 8000, until: 11000 });
    duel.stamina = staminaMax;
    const first = tap(duel, RIGHT_ARM);
    expect(kinds(first)).toEqual(['parried', 'hits']);
    expect(duel.enemy.health).toBe(100);
    // another limb: parried, but no second counter while the first is on the ring
    expect(kinds(tap(duel, LEFT_LEG))).toEqual(['parried']);
    // the counter lands where the first blow was parried
    expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 12 });
    const after = run(duel, 2000);
    expect(after.find((e) => e.kind === 'stance-end')).toMatchObject({ broken: false });
    // then the round goes on: a rest from 11s, the next attack at 16s
    expect(announced(run(duel, 5100))).toEqual(['Prod']);
  });

  it('blows before the stance is up land as usual', () => {
    const duel = duelWith(withTechnique({ ...VIGIL, counter: { ...VIGIL.counter, hits: [...VIGIL.counter.hits] } }));
    run(duel, 7600);
    expect(duel.enemy.stance).not.toBeNull();
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['strike']);
  });

  it('a full charge breaks the stance and lands', () => {
    const duel = duelWith(withTechnique({ ...VIGIL, counter: { ...VIGIL.counter, hits: [...VIGIL.counter.hits] } }));
    run(duel, 8100);
    commit(duel, 'right-arm');
    duel.pressButton(RIGHT_ARM);
    run(duel, 1300);
    const events = duel.releaseButton(RIGHT_ARM);
    expect(kinds(events)).toEqual(['stance-end', 'strike']);
    expect(events[0]).toMatchObject({ broken: true });
    expect(duel.enemy.stance).toBeNull();
  });

  it('a charge short of the stance\'s breakCharge is parried', () => {
    const duel = duelWith(withTechnique({ ...VIGIL, counter: { ...VIGIL.counter, hits: [...VIGIL.counter.hits] } }));
    run(duel, 8100);
    commit(duel, 'right-arm');
    duel.pressButton(RIGHT_ARM);
    run(duel, 400);
    expect(kinds(duel.releaseButton(RIGHT_ARM))).toEqual(['parried', 'hits']);
  });

  it('momentum stacks with every blow that lands, speeding the enemy up, and a clash takes it away', () => {
    const duel = duelWith(withTechnique({ kind: 'momentum', perStack: 0.1, maxStacks: 3 }));
    // the opening Poke lands before it's online: no stack
    run(duel, 3100);
    expect(duel.enemy.momentum).toBe(0);
    // Prod at 7.5s, landing at 9s: a stack, and the rest after it 10% shorter (4.5s): the next at 13.5s
    run(duel, 6000);
    expect(duel.enemy.momentum).toBe(1);
    expect(duel.enemy.haste).toBeCloseTo(0.9);
    expect(announced(run(duel, 4500))).toEqual(['Poke']);
    // on the ring at 14s, on the left arm: a clash
    run(duel, 550);
    duel.stamina = staminaMax;
    expect(kinds(tap(duel, POKE_EDGE))).toContain('clash');
    expect(duel.enemy.momentum).toBe(0);
  });

  it('momentum stops at its most stacks', () => {
    const duel = duelWith(withTechnique({ kind: 'momentum', perStack: 0.1, maxStacks: 2 }));
    run(duel, 3100);
    for (let i = 0; i < 4; i++) duel.enemy.gainMomentum();
    expect(duel.enemy.momentum).toBe(2);
  });
});

describe('the script', () => {
  const technique = (name: string, limb: LimbId, stage?: number): EnemyDef['techniques'][number] => ({
    name, icon: '?', limb, breakDamage: 10, effect: { kind: 'thorns', damagePerSecond: 1 }, stage,
  });

  it('without stages, goes in the order it\'s listed', () => {
    const def = enemy((d) => {
      d.techniques = [technique('A', 'left-arm'), technique('B', 'right-arm'), technique('C', 'left-leg')];
    });
    expect(scriptOrder(def, () => 0.99)).toEqual([0, 1, 2]);
  });

  it('goes stage by stage, shuffled within a stage', () => {
    const def = enemy((d) => {
      d.techniques = [technique('A', 'left-arm', 2), technique('B', 'right-arm', 1), technique('C', 'left-leg', 2), technique('D', 'right-leg', 2)];
    });
    const orders = new Set<string>();
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 50; i++) {
      const order = scriptOrder(def, random);
      expect(order[0]).toBe(1);
      expect([...order].sort()).toEqual([0, 1, 2, 3]);
      orders.add(order.join());
    }
    expect(orders.size).toBeGreaterThan(1);
  });
});

describe('the end', () => {
  it('is won when the enemy is down', () => {
    const duel = duelWith(enemy((def) => (def.health = TAP.damage)));
    const events = tap(duel, RIGHT_ARM);
    expect(events.at(-1)).toEqual({ kind: 'end', result: 'won' });
  });

  it('is lost when a blow takes the last HP', () => {
    const duel = duelWith(enemy(), { health: 5 });
    expect(run(duel, 2600).at(-1)).toEqual({ kind: 'end', result: 'lost' });
    expect(duel.health).toBe(0);
  });

});

describe('what the view asks', () => {
  it('says how each slot looks', () => {
    const duel = duelWith(enemy(), { ambush: 'you' });
    expect(duel.slotView('left-arm')).toMatchObject({ enabled: false, enableable: true, ready: false, committed: false });
    duel.pressSlot('left-arm');
    duel.releaseSlot();
    expect(duel.slotView('left-arm')).toMatchObject({ enabled: true, enableable: false, ready: true });
    duel.pressSlot('left-arm');
    duel.releaseSlot();
    expect(duel.slotView('left-arm')).toMatchObject({ committed: true, ready: false });
  });

  it('counts the taps left on a technique with several', () => {
    const triple: TechniqueDef = { name: 'Triple Strike', limb: 'right-leg', cost: 1, uses: { kind: 'taps', count: 3 }, tap: { kind: 'blow', blow: { damage: 3, critDamage: 6, clashFactor: 3 } } };
    const duel = new Duel({ ...rules(), techniques: [triple] }, {}, () => 0);
    commit(duel, 'right-leg');
    expect(duel.slotView('right-leg').taps).toBe(3);
    tap(duel, 0);
    expect(duel.slotView('right-leg').taps).toBe(2);
  });

  it('says what the button is doing', () => {
    const duel = duelWith();
    expect(duel.buttonMode).toBe('strike');
    duel.pressButton(0);
    run(duel, 200);
    expect(duel.buttonMode).toBe('guard');
    duel.releaseButton(0);
    commit(duel, 'right-arm');
    expect(duel.buttonMode).toBe('technique');
    duel.pressButton(0);
    expect(duel.buttonMode).toBe('charge');
  });
});
