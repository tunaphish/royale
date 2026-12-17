import { describe, expect, it, vi } from 'vitest';

// these tests are timed against a half-second announcement, whatever the game's is
vi.mock('../../../src/data/battle', async (importOriginal) => ({ ...(await importOriginal<object>()), ANNOUNCE_MS: 500 }));
import { chargesOf, Duel, type DuelEvent, type DuelSetup } from '../../../src/model/battle/duel';
import { HOLD_MIN_SPEND, LIMBS, PLAYER } from '../../../src/data/battle';
import {
  LIMB_ORDER,
  type DuelRules,
  type EnemyAttackDef,
  type EnemyDef,
  type EnemyEffect,
  type EnemyTechniqueDef,
  type LimbId,
  type PassiveDef,
  type PlacedTechnique,
} from '../../../src/model/battle/types';

/** Every kind of technique, so the rules are tested beyond the data's. */
const CHARGE: PlacedTechnique = { name: 'Charge', description: '', cost: 0, limb: 'right-arm', refillMs: 3000, uses: { kind: 'once' }, hold: { kind: 'charge', chargeMs: 1200, damage: 12, maxDamage: 30, critBonus: 12, clashFactor: 1, maxIndicatorSpeed: 360 } };
const PARRY: PlacedTechnique = { name: 'Parry', description: '', cost: 0, limb: 'left-arm', refillMs: 4000, uses: { kind: 'once' }, indicatorSpeed: 280, tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' } };
const EVADE: PlacedTechnique = { name: 'Evade', description: '', cost: 0, limb: 'left-leg', refillMs: 2000, uses: { kind: 'once' }, indicatorSpeed: 200, tap: { kind: 'answer', all: false, refund: 'crit', look: 'evade' } };
const TRIPLE: PlacedTechnique = { name: 'Triple Strike', description: '', cost: 0, limb: 'right-leg', refillMs: 3000, uses: { kind: 'taps', count: 3 }, tap: { kind: 'blow', blow: { damage: 4, critDamage: 8, clashFactor: 3 } } };
const FLURRY: PlacedTechnique = { name: 'Flurry', description: '', cost: 0, limb: 'right-leg', refillMs: 3000, uses: { kind: 'zone', indicatorSpeed: 30 }, tap: { kind: 'blow', blow: { damage: 3, critDamage: 6, clashFactor: 0 } } };
const SUNDER: PlacedTechnique = { name: 'Sunder', description: '', cost: 0, limb: 'right-leg', refillMs: 0, uses: { kind: 'once' }, tap: { kind: 'blow', blow: { damage: 4, critDamage: 8, clashFactor: 0, breakMultiplier: 3 } } };
const DEATHBLOW: PlacedTechnique = { name: 'Deathblow', description: '', cost: 0, limb: 'right-leg', refillMs: 3000, uses: { kind: 'once' }, indicatorSpeed: 80, tap: { kind: 'blow', blow: { damage: 0, critDamage: 28, clashFactor: 0, critOnly: true } } };
const SHIELD: PlacedTechnique = { name: 'Shield', description: '', cost: 0, limb: 'left-arm', refillMs: 3000, uses: { kind: 'once' }, hold: { kind: 'guard', takes: 0, maxMs: 2000, counter: false } };
const RIPOSTE: PlacedTechnique = { name: 'Riposte', description: '', cost: 0, limb: 'right-leg', refillMs: 3000, uses: { kind: 'once' }, hold: { kind: 'guard', takes: 0.5, maxMs: 2000, counter: true } };
const SWEEP: PlacedTechnique = { name: 'Sweep', description: '', cost: 0, limb: 'left-leg', refillMs: 3000, uses: { kind: 'once' }, tap: { kind: 'answer', all: true, refund: 'never', look: 'sweep' } };

const SPRINT: PlacedTechnique = { name: 'Sprint', description: '', cost: 0, limb: 'left-leg', refillMs: 0, uses: { kind: 'gauge', ms: 1000, refillMs: 4000 }, hold: { kind: 'sprint', indicatorSpeed: 300 } };

/** The loadout most tests use: one of each, a quadrant each. */
const LOADOUT = [CHARGE, PARRY, EVADE, TRIPLE];

const passive = (effect: PassiveDef['effect']): PassiveDef => ({ name: 'Test', description: '', cost: 0, limb: 'left-arm', icon: '?', effect });

/**
 * A small enemy, on the real player tuning: two light attacks in rotation.
 * With `random` at 0 its first attack is announced at 1s, on the ring at
 * 1.5s and lands at 2.5s on the left arm (315°), the first limb; then a 5s
 * rest, the next at 7.5s.
 */
const enemy = (change: (def: EnemyDef) => void = () => {}): EnemyDef => {
  const def: EnemyDef = {
    name: 'Dummy',
    character: 'thief',
    story: 'battle-thief',
    background: 'forest',
    health: 100,
    rounds: 1,
    music: 'knight',
    techniques: [],
    behavior: {
      pacing: { actions: [1, 1], gapMs: [1000, 1000], restMs: [5000, 5000] },
      openingMs: [1000, 1000],
      rotation: [
        { name: 'Poke', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }] },
        { name: 'Prod', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }] },
      ],
      moves: [],
      picks: {},
    },
  };
  change(def);
  return def;
};

/** An enemy technique, on the right leg unless said, breaking at 10. */
const technique = (effect: EnemyEffect, limb: LimbId = 'right-leg', breakDamage = 10, name = 'Test'): EnemyTechniqueDef => ({ name, description: '', icon: '?', limb, breakDamage, effect });

/** A signature attack, Big Swing (30 damage, 12s cooldown): online from the start, so it's the first attack (1s). */
const bigSwing = (change: (attack: EnemyAttackDef) => void = () => {}): EnemyTechniqueDef => {
  const attack: EnemyAttackDef = { name: 'Big Swing', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 30 }] };
  change(attack);
  return technique({ kind: 'attack', cooldownMs: 12000, attack }, 'right-leg', 50, 'Big Swing');
};

interface Fixture {
  foe?: EnemyDef;
  techniques?: EnemyTechniqueDef[];
  loadout?: PlacedTechnique[];
  passives?: PassiveDef[];
  setup?: DuelSetup;
}

const rules = ({ foe = enemy(), techniques = [], loadout = LOADOUT, passives = [] }: Fixture = {}): DuelRules => ({
  player: PLAYER,
  limbs: LIMBS,
  techniques: loadout,
  passives,
  enemy: foe,
  enemyTechniques: techniques,
});

/**
 * A duel with `random` at 0. Its actives start the round with their gauges
 * empty, as in the game; most tests want them full, so they are, unless `cooling`.
 */
const duelWith = (fixture: Fixture & { cooling?: boolean } = {}): Duel => {
  const duel = new Duel(rules(fixture), fixture.setup ?? {}, () => 0);
  if (!fixture.cooling) for (const t of duel.loadout) if (t.uses.kind !== 'gauge') duel.stock[t.limb] = chargesOf(t);
  return duel;
};

/** Runs the duel for `ms` in 50ms frames, returning everything it reported. */
const run = (duel: Duel, ms: number): DuelEvent[] => {
  const events: DuelEvent[] = [];
  for (let t = 0; t < ms; t += 50) events.push(...duel.tick(Math.min(50, ms - t)));
  return events;
};

const tap = (duel: Duel, angle: number): DuelEvent[] => [...duel.pressButton(angle), ...duel.releaseButton(angle)];

const kinds = (events: DuelEvent[]): string[] => events.map((e) => e.kind);

const announced = (events: DuelEvent[]): string[] => events.flatMap((e) => (e.kind === 'announce' ? [e.attack.name] : []));

/** When each attack is announced, in battle time. */
const announcedAt = (duel: Duel, ms: number): number[] => {
  const at: number[] = [];
  for (let t = 0; t < ms; t += 50) for (const e of duel.tick(50)) if (e.kind === 'announce') at.push(duel.clock);
  return at;
};

/** On the right arm, clear of its crit band (at the centre). */
const RIGHT_ARM = LIMBS['right-arm'].angle - 8;
/** The right arm's crit band, at its centre. */
const RIGHT_ARM_CRIT = LIMBS['right-arm'].angle;
const LEFT_ARM = LIMBS['left-arm'].angle;
const LEFT_LEG = LIMBS['left-leg'].angle - 8;
/** In the opening poke's arc (30° wide, on the left arm), clear of its crit zone. */
const POKE_EDGE = LIMBS['left-arm'].angle + 10;

describe('the action button', () => {
  it('does nothing with nothing on it', () => {
    const duel = duelWith();
    expect(duel.buttonMode).toBe('idle');
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['empty']);
    expect(duel.enemy.health).toBe(100);
  });

  it('takes a technique with a tap of its slot, and gives it up with another, unused', () => {
    const duel = duelWith();
    expect(duel.tapSlot('right-leg')).toEqual([{ kind: 'commit', limb: 'right-leg', name: 'Triple Strike', switchedFrom: null }]);
    expect(duel.buttonMode).toBe('technique');
    expect(kinds(duel.tapSlot('right-leg'))).toEqual(['uncommit']);
    expect(duel.committed).toBeNull();
    expect(duel.isReady('right-leg')).toBe(true);
  });

  it('switches to another ready technique, dropping the one on it unused', () => {
    const duel = duelWith();
    duel.tapSlot('right-arm');
    expect(duel.tapSlot('left-leg')[0]).toMatchObject({ kind: 'commit', limb: 'left-leg', switchedFrom: 'right-arm' });
    expect(duel.isReady('right-arm')).toBe(true);
  });

  it('only has slots for the quadrants the loadout fills', () => {
    const duel = duelWith({ loadout: [EVADE] });
    expect(duel.tapSlot('right-arm')).toEqual([]);
    expect(duel.canCommit('right-arm')).toBe(false);
  });
});

describe('gauges', () => {
  it('all start empty at the beginning of a round: every active waits for its first use', () => {
    const duel = duelWith({ loadout: [CHARGE, EVADE], cooling: true });
    expect(duel.slotView('right-arm')).toMatchObject({ ready: false, cooldown: 1 });
    expect(duel.tapSlot('right-arm')).toEqual([]);
    run(duel, EVADE.refillMs);
    expect(duel.slotView('left-leg').ready).toBe(true);
    expect(duel.slotView('right-arm').ready).toBe(false);
    run(duel, CHARGE.refillMs - EVADE.refillMs);
    expect(duel.slotView('right-arm').ready).toBe(true);
  });

  it('refill sooner with quick hands, and start full when the player ambushed the enemy', () => {
    const quick = duelWith({ loadout: [CHARGE], passives: [passive({ kind: 'cooldown', multiplier: 0.8 })], cooling: true });
    run(quick, CHARGE.refillMs * 0.8);
    expect(quick.slotView('right-arm').ready).toBe(true);
    const ambushing = duelWith({ loadout: [{ ...CHARGE, charges: 2 }], setup: { ambush: 'you' }, cooling: true });
    expect(ambushing.slotView('right-arm')).toMatchObject({ ready: true, charges: 2, maxCharges: 2 });
  });

  it('a use spends one, and it can go on the button again once one has refilled', () => {
    const duel = duelWith();
    duel.tapSlot('left-leg');
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.committed).toBeNull();
    expect(duel.canCommit('left-leg')).toBe(false);
    expect(duel.tapSlot('left-leg')).toEqual([]);
    expect(duel.slotView('left-leg').cooldown).toBe(1);
    run(duel, 1000);
    expect(duel.slotView('left-leg').cooldown).toBeCloseTo(0.5);
    run(duel, 1000);
    expect(duel.canCommit('left-leg')).toBe(true);
  });

  it('refill sooner with a cooldown passive', () => {
    const duel = duelWith({ passives: [passive({ kind: 'cooldown', multiplier: 0.5 })] });
    duel.tapSlot('left-leg');
    tap(duel, 0);
    run(duel, 1000);
    expect(duel.canCommit('left-leg')).toBe(true);
  });

  it('hold several uses: used back to back, then refilling one at a time, never past full', () => {
    const duel = duelWith({ loadout: [{ ...EVADE, charges: 2 }] });
    expect(duel.slotView('left-leg')).toMatchObject({ ready: true, charges: 2, maxCharges: 2, cooldown: 0 });
    duel.tapSlot('left-leg');
    tap(duel, 0);
    expect(duel.slotView('left-leg')).toMatchObject({ ready: true, charges: 1 });
    duel.tapSlot('left-leg');
    tap(duel, 0);
    expect(duel.slotView('left-leg')).toMatchObject({ ready: false, charges: 0, cooldown: 1 });
    run(duel, EVADE.refillMs);
    expect(duel.slotView('left-leg')).toMatchObject({ ready: true, charges: 1 });
    run(duel, EVADE.refillMs * 3);
    expect(duel.stock['left-leg']).toBe(2);
  });

  it('a hold spends its share of a use, at least the least a hold spends', () => {
    const duel = duelWith({ loadout: [SHIELD], foe: enemy((d) => (d.behavior.openingMs = [60000, 60000])) });
    duel.tapSlot('left-arm');
    duel.pressButton(0);
    run(duel, 1500);
    duel.releaseButton(0);
    // held 1.5s of its 2s
    expect(duel.stock['left-arm']).toBeCloseTo(0.25);
    run(duel, SHIELD.refillMs * 0.75);
    duel.tapSlot('left-arm');
    duel.pressButton(0);
    run(duel, 100);
    duel.releaseButton(0);
    expect(duel.stock['left-arm']).toBeCloseTo(1 - HOLD_MIN_SPEND);
  });

  it('a guard held as long as it can be spends a whole use', () => {
    const duel = duelWith({ loadout: [SHIELD], foe: enemy((d) => (d.behavior.openingMs = [60000, 60000])) });
    duel.tapSlot('left-arm');
    duel.pressButton(0);
    run(duel, 2100);
    expect(duel.guarding).toBe(false);
    // spent whole when it dropped, refilling since
    expect(duel.stock['left-arm']).toBeLessThan(0.1);
  });

  it("can't be dodged by switching mid-charge", () => {
    const duel = duelWith();
    duel.tapSlot('right-arm');
    duel.pressButton(0);
    run(duel, 200);
    expect(duel.tapSlot('left-leg')).toEqual([]);
    expect(duel.tapSlot('right-arm')).toEqual([]);
    expect(duel.committed?.limb).toBe('right-arm');
  });
});

describe('sprint', () => {
  // the enemy's first attack is on the ring at 1.5s: these all finish before it lands
  const sprinter = (): Duel => duelWith({ loadout: [CHARGE, PARRY, SPRINT, TRIPLE] });

  it('starts full and ready, even at the start of a round', () => {
    const duel = duelWith({ loadout: [SPRINT], cooling: true });
    expect(duel.gauge['left-leg']).toBe(1000);
    expect(duel.isReady('left-leg')).toBe(true);
    expect(duel.cooldown('left-leg')).toBe(0);
  });

  it('starts at its startMs, not ready while empty, and refills', () => {
    const duel = duelWith({ loadout: [{ ...SPRINT, uses: { kind: 'gauge', ms: 1000, refillMs: 4000, startMs: 0 } }], cooling: true });
    expect(duel.gauge['left-leg']).toBe(0);
    expect(duel.isReady('left-leg')).toBe(false);
    run(duel, 400);
    expect(duel.gauge['left-leg']).toBe(100);
    expect(duel.isReady('left-leg')).toBe(true);
  });

  it('goes on the button like any active, and speeds the indicator while held, draining its gauge', () => {
    const duel = sprinter();
    duel.tapSlot('left-leg');
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    expect(duel.pressButton(0)).toEqual([{ kind: 'sprint' }]);
    expect(duel.sprinting).toBe(true);
    expect(duel.indicatorSpeed).toBe(300);
    run(duel, 400);
    expect(duel.gauge['left-leg']).toBe(600);
    expect(duel.cooldown('left-leg')).toBeCloseTo(0.4);
    // let go: back to normal speed, still on the button, refilling
    duel.releaseButton(0);
    expect(duel.sprinting).toBe(false);
    expect(duel.committed?.limb).toBe('left-leg');
    run(duel, 400);
    expect(duel.gauge['left-leg']).toBe(700);
  });

  it('ends when its gauge runs dry, and does nothing held again until some has come back', () => {
    const duel = sprinter();
    duel.tapSlot('left-leg');
    duel.pressButton(0);
    const events = run(duel, 1100);
    expect(events).toContainEqual({ kind: 'sprint-end' });
    expect(duel.sprinting).toBe(false);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    duel.releaseButton(0);
    duel.gauge['left-leg'] = 0;
    expect(duel.pressButton(0)).toEqual([]);
    expect(duel.sprinting).toBe(false);
  });

  it('switches off for another active, which then does its own thing', () => {
    const duel = sprinter();
    duel.tapSlot('left-leg');
    duel.pressButton(0);
    run(duel, 200);
    duel.releaseButton(0);
    expect(duel.tapSlot('right-leg')).toEqual([{ kind: 'commit', limb: 'right-leg', name: 'Triple Strike', switchedFrom: 'left-leg' }]);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });
});

describe('enemy attacks', () => {
  it('come in a rotation', () => {
    const duel = duelWith();
    // an attack a burst, 5s rests: at 1s, 7.5s, 14s
    expect(announced(run(duel, 16000)).slice(0, 3)).toEqual(['Poke', 'Prod', 'Poke']);
  });

  it('take HP straight off when they land', () => {
    const duel = duelWith();
    expect(run(duel, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 10, blocked: false });
    expect(duel.health).toBe(PLAYER.health - 10);
  });

  it('do less with an armor passive', () => {
    const duel = duelWith({ passives: [passive({ kind: 'armor', reduction: 2 })] });
    expect(run(duel, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 8 });
  });

  it("clash with a blow in their arc: the attack cancelled, what the blow didn't cover spilling over as damage", () => {
    const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation[0].hits[0].damage = 30)) });
    run(duel, 1600);
    duel.tapSlot('right-leg');
    // a triple strike's cut (4) at three times into a 30: 18 spills over
    expect(tap(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'clash', crit: false, spill: 18 });
    expect(duel.health).toBe(PLAYER.health - 18);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
    expect(duel.enemy.health).toBe(100);
  });

  it("crit in the middle of their arc: a crit clash spills nothing, however big the attack", () => {
    const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation[0].hits[0].damage = 30)) });
    run(duel, 1600);
    duel.tapSlot('right-leg');
    expect(tap(duel, LEFT_ARM)[0]).toMatchObject({ kind: 'clash', crit: true, spill: 0 });
    expect(duel.health).toBe(PLAYER.health);
  });

  it('spill less with an armor passive', () => {
    const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation[0].hits[0].damage = 30)), passives: [passive({ kind: 'armor', reduction: 2 })] });
    run(duel, 1600);
    duel.tapSlot('right-leg');
    expect(tap(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'clash', spill: 16 });
  });

  it('let a tap still waiting to be told from a hold go off before the blow lands', () => {
    const duel = duelWith();
    duel.tapSlot('right-leg');
    run(duel, 2450);
    duel.pressButton(LEFT_ARM);
    const events = run(duel, 100);
    expect(kinds(events)).toContain('clash');
    expect(kinds(events)).not.toContain('hurt');
  });
});

describe('techniques', () => {
  it('a triple strike gives three taps: blows on limbs, or clashes at three times; then it cools down', () => {
    const duel = duelWith();
    duel.tapSlot('right-leg');
    expect(duel.committed?.usesLeft).toBe(3);
    expect(tap(duel, RIGHT_ARM)[0]).toMatchObject({ kind: 'strike', damage: 4 });
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    run(duel, 1600);
    // the last: into the poke (10), at 3 × 4 = 12: nothing spills
    expect(tap(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'clash', spill: 0 });
    expect(duel.committed).toBeNull();
    expect(duel.canCommit('right-leg')).toBe(false);
  });

  it('crits in the small band at the centre of a limb', () => {
    const duel = duelWith();
    duel.tapSlot('right-leg');
    expect(tap(duel, RIGHT_ARM_CRIT)[0]).toMatchObject({ kind: 'strike', crit: true, damage: 8 });
  });

  it('crit in a wider band with a focus passive', () => {
    const plain = duelWith();
    plain.tapSlot('right-leg');
    expect(tap(plain, RIGHT_ARM_CRIT + 2)[0]).toMatchObject({ crit: false });
    const focused = duelWith({ passives: [passive({ kind: 'focus', multiplier: 2 })] });
    focused.tapSlot('right-leg');
    expect(tap(focused, RIGHT_ARM_CRIT + 2)[0]).toMatchObject({ crit: true });
  });

  it('a parry deals nothing, and one that lands is ready again at once', () => {
    const duel = duelWith();
    run(duel, 1600);
    duel.tapSlot('left-arm');
    expect(tap(duel, LEFT_ARM)[0]).toMatchObject({ kind: 'answer', look: 'parry', refund: true });
    expect(duel.canCommit('left-arm')).toBe(true);
    expect(duel.enemy.health).toBe(100);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('a parry that misses cools down', () => {
    const duel = duelWith();
    duel.tapSlot('left-arm');
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.canCommit('left-arm')).toBe(false);
  });

  it('a parry on the button spins the indicator faster, until it is used', () => {
    const duel = duelWith();
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    duel.tapSlot('left-arm');
    expect(duel.indicatorSpeed).toBe(280);
    run(duel, 500);
    expect(duel.indicator).toBeCloseTo(140);
    tap(duel, 0);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });

  it('a charge builds while held and lands heavy where it is let go, then cools down', () => {
    const duel = duelWith();
    duel.tapSlot('right-arm');
    expect(kinds(duel.pressButton(0))).toEqual(['charge']);
    run(duel, 1200);
    expect(duel.charge).toBe(1);
    const [strike] = duel.releaseButton(LIMBS['right-leg'].angle - 8);
    expect(strike).toMatchObject({ kind: 'strike', charged: true, damage: 30 });
    expect(duel.committed).toBeNull();
    expect(duel.canCommit('right-arm')).toBe(false);
  });

  it('a charge builds exponentially, and speeds the indicator up as it does', () => {
    const duel = duelWith();
    duel.tapSlot('right-arm');
    duel.pressButton(0);
    run(duel, 600);
    expect(duel.indicatorSpeed).toBeGreaterThan(PLAYER.indicatorSpeed);
    expect(duel.indicatorSpeed).toBeLessThan((PLAYER.indicatorSpeed + 360) / 2);
    const [strike] = duel.releaseButton(LIMBS['right-leg'].angle - 8);
    expect(strike.kind === 'strike' && strike.damage).toBeLessThan(18);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });

  it('a full charge clashes a big attack with nothing spilling over', () => {
    const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation[0].hits[0] = { offset: 0, width: 30, windupMs: 3000, damage: 30 })) });
    run(duel, 1600);
    duel.tapSlot('right-arm');
    duel.pressButton(0);
    run(duel, 1200);
    expect(duel.releaseButton(LEFT_ARM)[0]).toMatchObject({ kind: 'clash', spill: 0 });
  });

  it("an evade makes a blow miss, however hard it hits; in its crit zone, it's ready again at once", () => {
    const crit = duelWith({ foe: enemy((def) => (def.behavior.rotation[0].hits[0].damage = 30)) });
    run(crit, 1600);
    crit.tapSlot('left-leg');
    expect(crit.indicatorSpeed).toBe(200);
    expect(tap(crit, LEFT_ARM)[0]).toMatchObject({ kind: 'answer', look: 'evade', crit: true, refund: true });
    expect(crit.canCommit('left-leg')).toBe(true);
    expect(kinds(run(crit, 1000))).not.toContain('hurt');
    const edge = duelWith();
    run(edge, 1600);
    edge.tapSlot('left-leg');
    expect(tap(edge, POKE_EDGE)[0]).toMatchObject({ kind: 'answer', crit: false, refund: false });
    expect(edge.canCommit('left-leg')).toBe(false);
  });

  it('an evade outside any arc is a miss, and still used', () => {
    const duel = duelWith();
    duel.tapSlot('left-leg');
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.committed).toBeNull();
  });

  it('a flurry lands on a limb, slows the indicator, and hits again on every tap in that zone', () => {
    const duel = duelWith({ loadout: [FLURRY] });
    duel.tapSlot('right-leg');
    const start = LIMBS['right-arm'].angle - 10;
    expect(tap(duel, start)[0]).toMatchObject({ kind: 'strike', limb: 'right-arm', damage: 3 });
    expect(duel.committed).toMatchObject({ limb: 'right-leg', zone: 'right-arm' });
    expect(duel.indicatorSpeed).toBe(30);
    for (let i = 0; i < 5; i++) expect(tap(duel, start + i)[0]).toMatchObject({ kind: 'strike', limb: 'right-arm' });
    expect(duel.enemy.health).toBe(100 - 6 * 3);
  });

  it('a flurry ends when the indicator leaves the zone, and cools down', () => {
    const duel = duelWith({ loadout: [FLURRY] });
    duel.tapSlot('right-leg');
    duel.indicator = LIMBS['right-arm'].angle;
    tap(duel, duel.indicator);
    expect(duel.committed?.zone).toBe('right-arm');
    // 11° to the zone's edge at 30°/s
    expect(kinds(run(duel, 500))).toContain('zone-end');
    expect(duel.committed).toBeNull();
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    expect(duel.canCommit('right-leg')).toBe(false);
  });

  it('a flurry that misses is used up', () => {
    const duel = duelWith({ loadout: [FLURRY] });
    duel.tapSlot('right-leg');
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.committed).toBeNull();
  });

  it("a sunder hits light but counts triple toward breaking the limb", () => {
    const duel = duelWith({ loadout: [SUNDER], techniques: [technique({ kind: 'thorns', damagePerSecond: 1, limbs: 1, spread: [0, 0] }, 'left-leg')] });
    duel.tapSlot('right-leg');
    const events = tap(duel, LEFT_LEG);
    // 4 damage, 12 toward the break (10)
    expect(events[0]).toMatchObject({ kind: 'strike', damage: 4 });
    expect(events.find((e) => e.kind === 'enemy-broken')).toMatchObject({ limb: 'left-leg', names: ['Test'] });
    expect(duel.enemy.health).toBe(96);
  });

  it('a deathblow slows the indicator, lands big on a crit, and misses anywhere else', () => {
    const duel = duelWith({ loadout: [DEATHBLOW] });
    duel.tapSlot('right-leg');
    expect(duel.indicatorSpeed).toBe(80);
    expect(tap(duel, RIGHT_ARM_CRIT)[0]).toMatchObject({ kind: 'strike', crit: true, damage: 28 });
    const other = duelWith({ loadout: [DEATHBLOW] });
    other.tapSlot('right-leg');
    expect(kinds(tap(other, RIGHT_ARM))).toEqual(['miss']);
  });

  it('a shield is raised the moment the button goes down, blocks blows whole, and drops at its most', () => {
    const duel = duelWith({ loadout: [SHIELD] });
    run(duel, 1000);
    duel.tapSlot('left-arm');
    expect(kinds(duel.pressButton(0))).toEqual(['guard']);
    expect(duel.guarding).toBe(true);
    expect(run(duel, 1600).find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true, damage: 0 });
    expect(duel.health).toBe(PLAYER.health);
    // up 2s at most: down at 3s, still held
    expect(kinds(run(duel, 500))).toContain('guard-end');
    expect(duel.guarding).toBe(false);
    expect(duel.canCommit('left-arm')).toBe(false);
  });

  it('a shield ends when let go, and cools down', () => {
    const duel = duelWith({ loadout: [SHIELD] });
    duel.tapSlot('left-arm');
    duel.pressButton(0);
    run(duel, 500);
    expect(duel.releaseButton(0)).toEqual([]);
    expect(duel.committed).toBeNull();
    expect(duel.guarding).toBe(false);
    expect(duel.canCommit('left-arm')).toBe(false);
  });

  it('a riposte takes half, and strikes back at the limb nearest each blow blocked', () => {
    const duel = duelWith({ loadout: [RIPOSTE] });
    run(duel, 1000);
    duel.tapSlot('right-leg');
    expect(kinds(duel.pressButton(0))).toEqual(['guard']);
    const events = run(duel, 1600);
    // the poke lands on the left arm: half taken, and struck back there for 10
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true, damage: 5 });
    expect(events.find((e) => e.kind === 'strike')).toMatchObject({ limb: 'left-arm', damage: 10 });
    expect(duel.health).toBe(PLAYER.health - 5);
    expect(duel.enemy.health).toBe(90);
  });

  it('a sweep clears the ring', () => {
    const duel = duelWith({ loadout: [SWEEP] });
    run(duel, 1600);
    duel.tapSlot('left-leg');
    expect(tap(duel, 0)[0]).toMatchObject({ kind: 'answer', look: 'sweep', hits: [expect.anything()] });
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });
});

describe("the enemy's techniques", () => {
  it('are all online from the start of the round', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'ward', limbs: 3 }, 'left-arm')] });
    expect(duel.enemy.techniques[0].online).toBe(true);
    expect(duel.isWarded('right-arm')).toBe(true);
  });

  it('a ward covers limbs at random each round, never its own', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let state = seed;
      const random = (): number => ((state = (state * 16807) % 2147483647) / 2147483647);
      const duel = new Duel(rules({ techniques: [technique({ kind: 'ward', limbs: 1 }, 'left-arm')] }), {}, random);
      const warded = LIMB_ORDER.filter((limb) => duel.isWarded(limb));
      expect(warded).toHaveLength(1);
      expect(warded).not.toContain('left-arm');
    }
  });

  it('a ward makes a limb take no damage', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'ward', limbs: 3 }, 'left-arm')] });
    duel.tapSlot('right-leg');
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['warded']);
    expect(duel.enemy.health).toBe(100);
  });

  it('break together: enough damage to a limb takes everything on it offline until the round ends', () => {
    const duel = duelWith({
      loadout: [SUNDER],
      techniques: [technique({ kind: 'ward', limbs: 3 }, 'left-arm', 10, 'Ward'), technique({ kind: 'thorns', damagePerSecond: 5, limbs: 4, spread: [0, 0] }, 'left-arm', 20, 'Thorns')],
    });
    // the most of theirs, 20, breaks the limb: 12 doesn't
    expect(duel.enemy.breakDamage('left-arm')).toBe(20);
    duel.tapSlot('right-leg');
    expect(kinds(tap(duel, LEFT_ARM - 8))).toEqual(['strike']);
    duel.tapSlot('right-leg');
    const events = tap(duel, LEFT_ARM - 8);
    expect(events.find((e) => e.kind === 'enemy-broken')).toMatchObject({ limb: 'left-arm', names: ['Ward', 'Thorns'] });
    expect(duel.isWarded('right-arm')).toBe(false);
    expect(duel.enemy.thornsAt(LEFT_ARM)).toBe(0);
    expect(duel.enemy.breakDamage('left-arm')).toBe(0);
  });

  it('a signature attack cuts in whenever it is off cooldown', () => {
    const duel = duelWith({ techniques: [bigSwing()] });
    // at once (1s), then Poke (7.5s), then it's off its 12s cooldown again (14s)
    expect(announced(run(duel, 16000)).slice(0, 3)).toEqual(['Big Swing', 'Poke', 'Big Swing']);
  });

  it('ambushed, its actives start on their cooldowns', () => {
    const duel = duelWith({ techniques: [bigSwing()], setup: { ambush: 'you' } });
    expect(announced(run(duel, 1100))).toEqual(['Poke']);
  });

  it('ambushing the player, it attacks at once', () => {
    const duel = duelWith({ setup: { ambush: 'them' } });
    expect(announced(run(duel, 100))).toEqual(['Poke']);
  });

  it('thorns cover limbs picked each round, spilling past their edges by their spread', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'thorns', damagePerSecond: 5, limbs: 4, spread: [6, 6] })] });
    const arcs = duel.enemy.techniques[0].arcs;
    expect(arcs).toHaveLength(4);
    for (const arc of arcs) {
      const limb = Object.values(LIMBS).find((l) => Math.abs(l.angle - arc.angle) < 1e-9)!;
      expect(arc.width).toBeCloseTo(limb.width + 12);
    }
    // only where they are
    expect(duel.enemy.thornsAt(LEFT_ARM + LIMBS['left-arm'].width / 2 + 5)).toBe(5);
    expect(duel.enemy.thornsAt(0)).toBe(0);
  });

  it('thorns hurt only while the button is held over them', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'thorns', damagePerSecond: 5, limbs: 1, spread: [0, 0] })] });
    // thorns over the whole ring
    duel.enemy.techniques[0].arcs = [{ angle: 0, width: 360 }];
    duel.tapSlot('right-arm');
    expect(kinds(duel.pressButton(0))).toEqual(['charge']);
    expect(kinds(run(duel, 1000))).toContain('thorns');
    expect(duel.health).toBeCloseTo(PLAYER.health - 5);
    duel.releaseButton(1000);
    // not held: nothing
    run(duel, 500);
    expect(duel.health).toBeCloseTo(PLAYER.health - 5);
  });

  it('thorns away from the indicator do nothing', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'thorns', damagePerSecond: 5, limbs: 1, spread: [0, 0] })] });
    duel.enemy.techniques[0].arcs = [{ angle: 180, width: 1 }];
    duel.tapSlot('right-arm');
    duel.pressButton(0);
    run(duel, 50);
    expect(duel.health).toBe(PLAYER.health);
  });

  it('armor covers limbs picked at the start of the round, taking its reduction off every blow', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'armor', reduction: 3, limbs: 2 })] });
    const covered = duel.enemy.techniques[0].limbs;
    expect(covered).toHaveLength(2);
    const bare = LIMB_ORDER.find((limb) => !covered.includes(limb))!;
    duel.tapSlot('right-leg');
    expect(tap(duel, LIMBS[covered[0]].angle - 8)[0]).toMatchObject({ kind: 'strike', damage: 1, armored: 3 });
    expect(tap(duel, LIMBS[bare].angle - 8)[0]).toMatchObject({ kind: 'strike', damage: 4, armored: 0 });
  });

  it('armor counts toward breaking only what gets through', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'armor', reduction: 3, limbs: 4 })] });
    duel.tapSlot('right-leg');
    tap(duel, LIMBS['right-leg'].angle - 8);
    expect(duel.enemy.limbDamage['right-leg']).toBe(1);
  });

  it("a super-armored attack can't be clashed: a blow goes through at half damage, and it still lands", () => {
    const duel = duelWith({ techniques: [bigSwing((attack) => (attack.superArmor = 0.5))] });
    run(duel, 1600);
    duel.tapSlot('right-leg');
    const events = tap(duel, LEFT_ARM + 5);
    expect(kinds(events)).toEqual(['strike']);
    expect(events[0]).toMatchObject({ damage: 2, halved: true });
    expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 });
  });

  it('a super-armored attack can still be answered', () => {
    const duel = duelWith({ techniques: [bigSwing((attack) => (attack.superArmor = 0.5))] });
    run(duel, 1600);
    duel.tapSlot('left-leg');
    expect(kinds(tap(duel, LEFT_ARM + 5))).toEqual(['answer']);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  const VIGIL: EnemyEffect = { kind: 'stance', durationMs: 3000, cooldownMs: 14000, breakCharge: 1, counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] } };

  it('a stance is taken in place of an attack, and parries blows with one counter at a time', () => {
    const duel = duelWith({ techniques: [technique(VIGIL)] });
    // at 1s, announced; up from 1.5s to 4.5s
    const events = run(duel, 1600);
    expect(events.find((e) => e.kind === 'stance')).toMatchObject({ name: 'Test', from: 1500, until: 4500 });
    duel.tapSlot('right-leg');
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['parried', 'hits']);
    expect(duel.enemy.health).toBe(100);
    // another limb: parried, but no second counter while the first is on the ring
    expect(kinds(tap(duel, LEFT_LEG))).toEqual(['parried']);
    expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 12 });
    expect(run(duel, 2000).find((e) => e.kind === 'stance-end')).toMatchObject({ broken: false });
    // then the round goes on: a rest from 4.5s, the next attack at 9.5s
    expect(announced(run(duel, 5100))).toEqual(['Poke']);
  });

  describe('its moves', () => {
    /** What it does first at 1s, with Vigil and Big Swing both ready, `random` rolling `roll`. */
    const first = (moves: EnemyDef['behavior']['moves'], roll = 0, change: (duel: Duel) => void = () => {}): string[] => {
      const foe = enemy((def) => (def.behavior.moves = moves));
      const duel = new Duel({ ...rules({ foe, techniques: [technique(VIGIL, 'right-leg', 10, 'Vigil'), bigSwing()] }), enemyTechniqueIds: ['vigil', 'big-swing'] }, {}, () => roll);
      change(duel);
      return run(duel, 1100).flatMap((e) => (e.kind === 'stance' ? [e.name] : e.kind === 'announce' ? [e.attack.name] : []));
    };

    it('picks among its ready actives by weight', () => {
      // equal weights: the roll decides, in loadout order
      expect(first([], 0)).toEqual(['Vigil']);
      expect(first([], 0.6)).toEqual(['Big Swing']);
      // Vigil weighed 4 to 1: a roll of 0.6 still lands on it
      expect(first([{ use: 'vigil', weight: 4 }], 0.6)).toEqual(['Vigil']);
    });

    it('takes an active only while its condition holds, by ID or by kind', () => {
      expect(first([{ use: 'stance', when: { hpBelow: 0.5 } }])).toEqual(['Big Swing']);
      expect(first([{ use: 'vigil', when: { hpBelow: 0.5 } }], 0, (d) => (d.enemy.health = 40))).toEqual(['Vigil']);
      expect(first([{ use: 'vigil', when: { playerHpBelow: 0.5 } }])).toEqual(['Big Swing']);
      // a later rule naming it is its fallback
      expect(first([{ use: 'vigil', when: { hpBelow: 0.5 } }, { use: 'vigil', weight: 1 }])).toEqual(['Vigil']);
    });

    it('sees the player holding the button', () => {
      // a charge held from the start
      const holding = first([{ use: 'vigil', when: { playerHolding: true } }], 0, (d) => {
        d.stock['right-arm'] = 1;
        d.tapSlot('right-arm');
        d.pressButton(0);
      });
      expect(holding).toEqual(['Vigil']);
      expect(first([{ use: 'vigil', when: { playerHolding: true } }])).toEqual(['Big Swing']);
    });

    it('falls back on its rotation when no active is allowed', () => {
      expect(first([{ use: 'stance', when: { hpBelow: 0.1 } }, { use: 'attack', when: { hpBelow: 0.1 } }])).toEqual(['Poke']);
    });
  });

  describe('its aim', () => {
    const aimed = (aim: EnemyAttackDef['aim'], change: (duel: Duel) => void = () => {}): number => {
      const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation[0].aim = aim)) });
      change(duel);
      const hits = run(duel, 1600).find((e) => e.kind === 'hits');
      return hits?.kind === 'hits' ? hits.hits[0].angle : NaN;
    };

    it('at the indicator, away from it, at random, or at the limb last struck', () => {
      // the hits go up at 1.5s: where the indicator is then
      const duel = duelWith();
      run(duel, 1500);
      expect(aimed('indicator')).toBeCloseTo(duel.indicator, 5);
      expect(aimed('away')).toBeCloseTo((duel.indicator + 180) % 360, 5);
      // random at 0: the first limb
      expect(aimed('random')).toBe(LIMBS['left-arm'].angle);
      expect(aimed('last', (d) => {
        d.tapSlot('right-leg');
        tap(d, RIGHT_ARM);
      })).toBe(LIMBS['right-arm'].angle);
    });
  });

  it('a heal lands unless it is answered: the enemy gets HP back, the player takes nothing', () => {
    const tea = (change: (duel: Duel) => void = () => {}) => {
      const foe = enemy((def) => (def.behavior.rotation = [{ name: 'Tea', heal: 14, hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 0 }] }]));
      const duel = duelWith({ foe });
      duel.enemy.health = 50;
      change(duel);
      return { duel, events: run(duel, 2600) };
    };
    const drunk = tea();
    expect(drunk.events.find((e) => e.kind === 'enemy-heal')).toMatchObject({ heal: 14 });
    expect(drunk.duel.enemy.health).toBe(64);
    expect(drunk.duel.health).toBe(PLAYER.health);
    // evaded: nothing
    const evaded = tea((d) => {
      run(d, 1600);
      d.tapSlot('left-leg');
      tap(d, LIMBS['left-arm'].angle);
    });
    expect(evaded.events.some((e) => e.kind === 'enemy-heal')).toBe(false);
    expect(evaded.duel.enemy.health).toBe(50);
  });

  it('blows before the stance is up land as usual', () => {
    const duel = duelWith({ techniques: [technique(VIGIL)] });
    run(duel, 1100);
    expect(duel.enemy.stance).not.toBeNull();
    duel.tapSlot('right-leg');
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['strike']);
  });

  it('a full charge breaks the stance and lands', () => {
    const duel = duelWith({ techniques: [technique(VIGIL)] });
    run(duel, 1600);
    duel.tapSlot('right-arm');
    duel.pressButton(RIGHT_ARM);
    run(duel, 1300);
    const events = duel.releaseButton(RIGHT_ARM);
    expect(kinds(events)).toEqual(['stance-end', 'strike']);
    expect(events[0]).toMatchObject({ broken: true });
    expect(duel.enemy.stance).toBeNull();
  });

  it("a charge short of the stance's breakCharge is parried", () => {
    const duel = duelWith({ techniques: [technique(VIGIL)] });
    run(duel, 1600);
    duel.tapSlot('right-arm');
    duel.pressButton(RIGHT_ARM);
    run(duel, 400);
    expect(kinds(duel.releaseButton(RIGHT_ARM))).toEqual(['parried', 'hits']);
  });

  it('momentum stacks with every blow that lands, speeding the enemy up, and a clash takes it away', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'momentum', perStack: 0.1, maxStacks: 3 })] });
    // Poke lands at 2.5s: a stack, and the rest after it 10% shorter (4.5s): Prod at 7s
    run(duel, 2600);
    expect(duel.enemy.momentum).toBe(1);
    expect(duel.enemy.haste).toBeCloseTo(0.9);
    expect(announced(run(duel, 4500))).toEqual(['Prod']);
    // on the ring at 7.5s, on the left arm: a clash
    run(duel, 550);
    duel.tapSlot('right-leg');
    expect(kinds(tap(duel, POKE_EDGE))).toContain('clash');
    expect(duel.enemy.momentum).toBe(0);
  });

  it('narrowing makes every hit narrower, so a tap near its edge no longer clashes', () => {
    const narrowed = duelWith({ techniques: [technique({ kind: 'narrow', multiplier: 0.6 })] });
    run(narrowed, 1600);
    // the poke, 30° wide: 18° narrowed, its crit zone no wider
    const [hit] = narrowed.hits;
    expect(hit.width).toBeCloseTo(18);
    expect(hit.critWidth).toBeLessThanOrEqual(hit.width);
    // 10° off its centre: inside 30°, outside 18°
    narrowed.tapSlot('right-leg');
    expect(kinds(tap(narrowed, POKE_EDGE))).not.toContain('clash');
    const plain = duelWith();
    run(plain, 1600);
    plain.tapSlot('right-leg');
    expect(kinds(tap(plain, POKE_EDGE))).toContain('clash');
  });

  it('momentum stops at its most stacks', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'momentum', perStack: 0.1, maxStacks: 2 })] });
    for (let i = 0; i < 4; i++) duel.enemy.hitLanded();
    expect(duel.enemy.momentum).toBe(2);
  });

  it("a read catches a blow on the same limb as the last, setting the player's actives back", () => {
    const duel = duelWith({ techniques: [technique({ kind: 'read', delayMs: 2000 })] });
    duel.tapSlot('left-leg');
    tap(duel, 0);
    run(duel, 1000);
    const evadeStock = duel.stock['left-leg']!;
    const parryStock = duel.stock['left-arm']!;
    duel.tapSlot('right-leg');
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['strike']);
    expect(tap(duel, RIGHT_ARM)[0]).toMatchObject({ kind: 'caught', limb: 'right-arm', delayMs: 2000 });
    expect(duel.enemy.health).toBe(96);
    // the one refilling loses 2s of refilling, and so does the one on the button; a full one keeps it
    expect(duel.stock['left-leg']).toBeCloseTo(Math.max(0, evadeStock - 2000 / EVADE.refillMs));
    expect(duel.stock['right-leg']).toBeCloseTo(1 - 2000 / TRIPLE.refillMs);
    expect(duel.stock['left-arm']).toBe(parryStock);
  });

  it('without a read, the same limb twice lands twice', () => {
    const duel = duelWith();
    duel.tapSlot('right-leg');
    tap(duel, RIGHT_ARM);
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['strike']);
  });

  it('a draw is hidden until its last moments, with its own crit zone', () => {
    const duel = duelWith({ techniques: [bigSwing((attack) => {
      attack.hiddenMs = 700;
      attack.hits[0].critWidth = 9;
    })] });
    run(duel, 1600);
    const [hit] = duel.hits;
    expect(hit.shownAt).toBe(1500);
    expect(hit.revealAt).toBe(1800);
    expect(hit.critWidth).toBe(9);
  });

  it('a crit clash on a hit that staggers puts off the next attack', () => {
    const duel = duelWith({ techniques: [bigSwing((attack) => {
      attack.staggerMs = 2000;
      attack.hits[0].critWidth = 9;
    })] });
    run(duel, 1600);
    duel.tapSlot('right-leg');
    const [hit] = duel.hits;
    const events = tap(duel, hit.angle + 3);
    expect(events.find((e) => e.kind === 'clash')).toMatchObject({ crit: true });
    expect(events.find((e) => e.kind === 'stagger')).toMatchObject({ ms: 2000 });
    // it would have come at 7.5s (5s after the swing's landing at 2.5s): staggered, at 9.5s
    const at = announcedAt(duel, 9000);
    expect(Math.round(at[0] / 100) * 100).toBe(9500);
  });

  it("a clash off the crit zone doesn't stagger", () => {
    const duel = duelWith({ techniques: [bigSwing((attack) => (attack.staggerMs = 2000))] });
    run(duel, 1600);
    duel.tapSlot('right-leg');
    expect(kinds(tap(duel, duel.hits[0].angle + 10))).not.toContain('stagger');
  });

  const TEA: EnemyEffect = { kind: 'rest', cooldownMs: 16000, durationMs: 3000, healPerSecond: 4, maxHeal: 10, flusterMs: 1500 };

  it('a rest is taken in place of an attack, healing until it ends, up to its most', () => {
    const duel = duelWith({ techniques: [technique(TEA)] });
    duel.enemy.health = 50;
    // at 1s, announced; resting from 1.5s to 4.5s
    expect(run(duel, 1600).find((e) => e.kind === 'rest')).toMatchObject({ name: 'Test', from: 1500, until: 4500 });
    run(duel, 900);
    expect(duel.enemy.health).toBeCloseTo(54, 0);
    // 3s at 4 a second is 12: capped at 10
    expect(run(duel, 2100).find((e) => e.kind === 'rest-end')).toMatchObject({ interrupted: false, healed: 10 });
    expect(duel.enemy.health).toBeCloseTo(60);
  });

  it('a blow that lands interrupts the rest, and flusters the enemy', () => {
    const duel = duelWith({ techniques: [technique(TEA)] });
    run(duel, 2000);
    duel.tapSlot('right-leg');
    const events = tap(duel, RIGHT_ARM);
    expect(kinds(events)).toEqual(['strike', 'rest-end']);
    expect(events[1]).toMatchObject({ interrupted: true });
    expect(duel.enemy.rest).toBeNull();
    // the round goes on from 2s: a 5s rest, 1.5s more flustered: the next attack at 8.5s
    const at = announcedAt(duel, 7000);
    expect(Math.round(at[0] / 100) * 100).toBe(8500);
  });

  it("a blow during the rest's announcement doesn't interrupt it", () => {
    const duel = duelWith({ techniques: [technique(TEA)] });
    run(duel, 1100);
    duel.tapSlot('right-leg');
    expect(kinds(tap(duel, RIGHT_ARM))).toEqual(['strike']);
    expect(duel.enemy.rest).not.toBeNull();
  });

  it('a turning cut jumps round the ring, and can only be clashed once it has', () => {
    const duel = duelWith({ techniques: [bigSwing((attack) => (attack.turn = { afterMs: 500, by: 180 }))] });
    // on the ring at 1.5s on the left arm (315°); it turns at 2s, to 135°, and lands at 2.5s
    run(duel, 1600);
    const [hit] = duel.hits;
    expect(hit.angle).toBe(315);
    duel.tapSlot('right-leg');
    // before it turns, a blow in its arc goes through to the limb
    expect(kinds(tap(duel, LEFT_ARM + 5))).toEqual(['strike']);
    expect(run(duel, 450).find((e) => e.kind === 'turn')).toMatchObject({ from: 315 });
    expect(hit.angle).toBe(135);
    expect(kinds(tap(duel, 140))).toContain('clash');
  });

  it('a rush brings attacks back to back for its duration, then its rest', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'rush', cooldownMs: 20000, durationMs: 3000, gapMs: [300, 300], haste: 1, restMs: 8000 })] });
    // at 1s, the rush in place of an attack: its first attack after the announcement (1.5s), until 4.5s
    expect(run(duel, 1100).find((e) => e.kind === 'rush')).toMatchObject({ name: 'Test', until: 4500 });
    // 1.5s lands at 3s, the next 300ms later (3.3s) lands at 4.8s: past 4.5s, so the rest (8s): 12.8s
    const at = announcedAt(duel, 13000);
    expect(at.slice(0, 3).map((t) => Math.round(t / 100) * 100)).toEqual([1500, 3300, 12800]);
    expect(duel.enemy.rush).toBeNull();
  });

  it('a rush speeds up announcements and wind-ups by its haste, but not its own gaps', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'rush', cooldownMs: 20000, durationMs: 3000, gapMs: [300, 300], haste: 0.5, restMs: 8000 })] });
    // its first attack announced at 1.5s: on the ring 250ms later, landing 500ms after that
    run(duel, 1800);
    const [hit] = duel.hits;
    expect(hit.shownAt).toBe(1750);
    expect(hit.landsAt).toBe(2250);
    // then 300ms (not 150) to the next: announced at 2.55s
    const at = announcedAt(duel, 1000);
    expect(Math.round(at[0] / 50) * 50).toBe(2550);
  });
});

describe('the end of a round', () => {
  it('is won when the enemy is down', () => {
    const duel = duelWith({ foe: enemy((def) => (def.health = 4)) });
    duel.tapSlot('right-leg');
    expect(tap(duel, RIGHT_ARM).at(-1)).toEqual({ kind: 'end', result: 'won' });
  });

  it('is lost when a blow takes the last HP', () => {
    const duel = duelWith({ setup: { health: 5 } });
    expect(run(duel, 2600).at(-1)).toEqual({ kind: 'end', result: 'lost' });
    expect(duel.health).toBe(0);
  });

  it('is fled', () => {
    const duel = duelWith();
    expect(duel.flee()).toEqual([{ kind: 'end', result: 'fled' }]);
  });
});

describe('what the view asks', () => {
  it('says how each slot looks', () => {
    const duel = duelWith();
    expect(duel.slotView('left-leg')).toEqual({ ready: true, committed: false, taps: 0, cooldown: 0, charges: 1, maxCharges: 1 });
    duel.tapSlot('left-leg');
    expect(duel.slotView('left-leg')).toMatchObject({ ready: false, committed: true });
    tap(duel, 0);
    expect(duel.slotView('left-leg')).toMatchObject({ ready: false, committed: false, cooldown: 1 });
  });

  it('counts the taps left on a technique with several', () => {
    const duel = duelWith();
    duel.tapSlot('right-leg');
    expect(duel.slotView('right-leg').taps).toBe(3);
    tap(duel, 0);
    expect(duel.slotView('right-leg').taps).toBe(2);
  });

  it('says what the button is doing', () => {
    const duel = duelWith({ loadout: [CHARGE, SHIELD] });
    expect(duel.buttonMode).toBe('idle');
    duel.tapSlot('left-arm');
    expect(duel.buttonMode).toBe('technique');
    duel.pressButton(0);
    expect(duel.buttonMode).toBe('guard');
    duel.releaseButton(0);
    duel.tapSlot('right-arm');
    duel.pressButton(0);
    expect(duel.buttonMode).toBe('charge');
  });
});
