import { describe, expect, it, vi } from 'vitest';

// these tests are timed against a half-second announcement, whatever the game's is
vi.mock('../../../src/data/battle', async (importOriginal) => ({ ...(await importOriginal<object>()), ANNOUNCE_MS: 500 }));
import { Duel, type DuelEvent, type DuelSetup } from '../../../src/model/battle/duel';
import { PLAYER, ZONES } from '../../../src/data/battle';
import type {
  DuelRules,
  EnemyAttackDef,
  EnemyDef,
  EnemyEffect,
  EnemyTechniqueDef,
  PassiveDef,
  PlacedTechnique,
  RotationEntry,
} from '../../../src/model/battle/types';

/** Every kind of technique, so the rules are tested beyond the data's. Slots 0–3 for the usual loadout. */
const CHARGE: PlacedTechnique = { name: 'Charge', description: '', cost: 0, slot: 0, atb: 1, atbPerSecond: 0.5, uses: { kind: 'once' }, hold: { kind: 'charge', chargeMs: 1200, damage: 12, maxDamage: 30, critBonus: 12, maxIndicatorSpeed: 360 } };
const PARRY: PlacedTechnique = { name: 'Parry', description: '', cost: 0, slot: 1, atb: 2, uses: { kind: 'once' }, indicatorSpeed: 280, tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' } };
const EVADE: PlacedTechnique = { name: 'Evade', description: '', cost: 0, slot: 2, atb: 1, uses: { kind: 'once' }, indicatorSpeed: 200, tap: { kind: 'answer', all: false, refund: 'crit', look: 'evade' } };
const TRIPLE: PlacedTechnique = { name: 'Triple Strike', description: '', cost: 0, slot: 3, atb: 1.5, uses: { kind: 'taps', count: 3 }, tap: { kind: 'blow', blow: { damage: 4, critDamage: 8 } } };
const FLURRY: PlacedTechnique = { name: 'Flurry', description: '', cost: 0, slot: 3, atb: 2, uses: { kind: 'zone', indicatorSpeed: 30 }, tap: { kind: 'blow', blow: { damage: 3, critDamage: 6 } } };
const DEATHBLOW: PlacedTechnique = { name: 'Deathblow', description: '', cost: 0, slot: 3, atb: 1.5, uses: { kind: 'once' }, indicatorSpeed: 80, tap: { kind: 'blow', blow: { damage: 0, critDamage: 28, critOnly: true } } };
const SHIELD: PlacedTechnique = { name: 'Shield', description: '', cost: 0, slot: 1, atb: 1, uses: { kind: 'once' }, hold: { kind: 'guard', takes: 0, maxMs: 2000, counter: false } };
const RIPOSTE: PlacedTechnique = { name: 'Riposte', description: '', cost: 0, slot: 3, atb: 1, uses: { kind: 'once' }, hold: { kind: 'guard', takes: 0.5, maxMs: 2000, counter: true } };
const SWEEP: PlacedTechnique = { name: 'Sweep', description: '', cost: 0, slot: 2, atb: 3, uses: { kind: 'once' }, tap: { kind: 'answer', all: true, refund: 'never', look: 'sweep' } };
const SPRINT: PlacedTechnique = { name: 'Sprint', description: '', cost: 0, slot: 4, atb: 0, atbPerSecond: 1, uses: { kind: 'once' }, hold: { kind: 'sprint', indicatorSpeed: 300 } };

/** The loadout most tests use: one of each, a slot each. */
const LOADOUT = [CHARGE, PARRY, EVADE, TRIPLE];

const passive = (effect: PassiveDef['effect']): PassiveDef => ({ name: 'Test', description: '', cost: 0, icon: '?', effect });

/** An attack: one 30° hit, landing 1s after it's on the ring. */
const attack = (name: string, damage = 10, change: (attack: EnemyAttackDef) => void = () => {}): EnemyAttackDef => {
  const def: EnemyAttackDef = { name, hits: [{ offset: 0, width: 30, windupMs: 1000, damage }] };
  change(def);
  return def;
};

/**
 * A small enemy, on the real player tuning and the four zones at the
 * diagonals. It acts once, then rests 5s (2s between actions in a burst of
 * more). With `random` at 0 it aims at 0°: Poke is announced at 1s, on the
 * ring at 1.5s, and lands at 2.5s; the next is announced at 7.5s.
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
      openingMs: [1000, 1000],
      pacing: { actions: [1, 1], gapMs: [2000, 2000], restMs: [5000, 5000] },
      rotation: [{ attack: attack('Poke') }],
      picks: {},
    },
  };
  change(def);
  return def;
};

/** An enemy technique. */
const technique = (effect: EnemyEffect, name = 'Test'): EnemyTechniqueDef => ({ name, description: '', icon: '?', effect });

/** A signature attack, Big Swing (30 damage): with `random` at 0 it comes first, its actives before its plain attacks. */
const bigSwing = (change: (attack: EnemyAttackDef) => void = () => {}): EnemyTechniqueDef => technique({ kind: 'attack', attack: attack('Big Swing', 30, change) }, 'Big Swing');

interface Fixture {
  foe?: EnemyDef;
  techniques?: EnemyTechniqueDef[];
  /** Their IDs, for rotation rules by ID. */
  ids?: string[];
  loadout?: PlacedTechnique[];
  passives?: PassiveDef[];
  setup?: DuelSetup;
}

const rules = ({ foe = enemy(), techniques = [], loadout = LOADOUT, passives = [], ids }: Fixture = {}): DuelRules => ({
  player: PLAYER,
  zones: ZONES,
  techniques: loadout,
  passives,
  enemy: foe,
  enemyTechniques: techniques,
  enemyTechniqueIds: ids,
});

/** A duel with `random` at 0. Its ATB starts the round empty, as in the game; most tests want it full, so it is, unless `empty`. */
const duelWith = (fixture: Fixture & { empty?: boolean } = {}): Duel => {
  const duel = new Duel(rules(fixture), fixture.setup ?? {}, () => 0);
  if (!fixture.empty) duel.atb.value = duel.atb.bars;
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

const announced = (events: DuelEvent[]): string[] => events.flatMap((e) => (e.kind === 'announce' ? [e.attack.name] : e.kind === 'stance' || e.kind === 'rest' ? [e.name] : []));

/** When each attack is announced, in battle time. */
const announcedAt = (duel: Duel, ms: number): number[] => {
  const at: number[] = [];
  for (let t = 0; t < ms; t += 50) for (const e of duel.tick(50)) if (e.kind === 'announce') at.push(duel.clock);
  return at;
};

/** The zone at 135°, clear of its crit band (at its centre). */
const RESTING = 135 - 8;
/** The zone at 45°, beside Poke's arc, clear of its crit band. */
const OPENING = 45 + 8;
/** In Poke's arc (30° wide, at 0°), clear of its crit zone; and its crit zone. */
const POKE_EDGE = 10;
const POKE_CRIT = 0;

describe('the action button', () => {
  it('blocks with nothing on it, held: free to raise, every blow whole, paying by its damage', () => {
    const duel = duelWith();
    expect(duel.buttonMode).toBe('idle');
    run(duel, 2200);
    // a press is a tap until it's held 150ms; then the block is up, for nothing (but its drain)
    expect(duel.pressButton(RESTING)).toEqual([]);
    expect(kinds(run(duel, 150))).toContain('guard');
    expect(duel.buttonMode).toBe('guard');
    expect(duel.blocking).toBe(true);
    // only its drain so far (a frame of it), no cost to raise
    expect(duel.atb.value).toBeGreaterThan(2.8);
    // Poke (10) lands at 2.5s: blocked whole, for 10/16 of a bar, and the drain meanwhile
    const before = duel.atb.value;
    const events = run(duel, 300);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ damage: 0, blocked: true });
    expect(duel.health).toBe(PLAYER.health);
    // (the bar still refilling: nothing is on the button)
    expect(duel.atb.value).toBeCloseTo(before - 10 * PLAYER.block.atbPerDamage - 0.3 * PLAYER.block.atbPerSecond + 300 / PLAYER.atb.refillMs, 1);
    expect(duel.releaseButton(RESTING)).toEqual([]);
    expect(duel.buttonMode).toBe('idle');
    expect(duel.enemy.health).toBe(100);
  });

  it('drains the bar fast while blocking, and drops the block when it runs out, locking the player out', () => {
    const duel = duelWith();
    duel.pressButton(0);
    // 1 a second (less the refilling, and the blows it blocks): a full bar lasts a few seconds
    run(duel, 1000);
    expect(duel.blocking).toBe(true);
    expect(duel.atb.value).toBeLessThan(2.5);
    const events = run(duel, 4000);
    // overspent by a sliver: locked out until the bar refills that sliver
    expect(kinds(events)).toEqual(expect.arrayContaining(['overspent', 'guard-end']));
    expect(duel.blocking).toBe(false);
  });

  it('drops a block that a blow overspends', () => {
    const duel = duelWith({ empty: true });
    run(duel, 2200);
    duel.atb.value = 0.2;
    duel.pressButton(RESTING);
    // Poke lands at 2.5s: blocked whole, but its bar overspends
    const events = run(duel, 400);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ damage: 0, blocked: true });
    expect(kinds(events)).toEqual(expect.arrayContaining(['overspent', 'guard-end']));
    expect(duel.blocking).toBe(false);
    expect(duel.atb.locked).toBe(true);
  });

  it('evades with nothing on it, tapped: with no enemy hit on the ring, a miss, for half a bar', () => {
    const duel = duelWith();
    expect(kinds(tap(duel, RESTING))).toEqual(['miss']);
    expect(duel.atb.value).toBe(3 - PLAYER.evade.atb);
  });

  it('evades inside an arc for half a bar; outside one, it misses, for half a bar too', () => {
    const duel = duelWith();
    // Poke is on the ring from 1.5s
    run(duel, 1600);
    expect(kinds(tap(duel, RESTING))).toEqual(['miss']);
    expect(duel.atb.value).toBe(3 - PLAYER.evade.atb);
    expect(tap(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'answer', look: 'evade', refund: false });
    expect(duel.atb.value).toBe(3 - 2 * PLAYER.evade.atb);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  it('an evade can overspend, locking the player out', () => {
    const duel = duelWith({ empty: true });
    run(duel, 1600);
    duel.atb.value = 0;
    expect(kinds(tap(duel, POKE_EDGE))).toEqual(['overspent', 'answer']);
    expect(duel.atb.locked).toBe(true);
  });

  it('takes a technique with a tap of its slot, and gives it up with another, unused and unpaid', () => {
    const duel = duelWith();
    expect(duel.tapSlot(3)).toEqual([{ kind: 'commit', slot: 3, name: 'Triple Strike', switchedFrom: null }]);
    expect(duel.buttonMode).toBe('technique');
    expect(kinds(duel.tapSlot(3))).toEqual(['uncommit']);
    expect(duel.committed).toBeNull();
    expect(duel.atb.value).toBe(3);
  });

  it('switches to another technique, dropping the one on it unused', () => {
    const duel = duelWith();
    duel.tapSlot(0);
    expect(duel.tapSlot(2)[0]).toMatchObject({ kind: 'commit', slot: 2, switchedFrom: 0 });
    expect(duel.canCommit(0)).toBe(true);
  });

  it('only has slots the loadout fills', () => {
    const duel = duelWith({ loadout: [EVADE] });
    expect(duel.tapSlot(0)).toEqual([]);
    expect(duel.canCommit(0)).toBe(false);
  });
});

describe('the ATB bar', () => {
  it('starts a round empty, refills a bar every refillMs, and starts full when the player ambushed the enemy', () => {
    const duel = duelWith({ empty: true });
    expect(duel.atb.value).toBe(0);
    run(duel, PLAYER.atb.refillMs);
    expect(duel.atb.value).toBeCloseTo(1);
    expect(duelWith({ empty: true, setup: { ambush: 'you' } }).atb.value).toBe(3);
  });

  it('refills faster with Quick Hands', () => {
    const duel = duelWith({ empty: true, passives: [passive({ kind: 'refill', multiplier: 1.2 })] });
    run(duel, PLAYER.atb.refillMs);
    expect(duel.atb.value).toBeCloseTo(1.2);
  });

  it('pays for a technique on its first use, used or missed', () => {
    const duel = duelWith();
    duel.tapSlot(2);
    expect(kinds(tap(duel, RESTING))).toEqual(['miss']);
    expect(duel.atb.value).toBe(2);
  });

  it('pays for a technique with several taps on its first', () => {
    const duel = duelWith();
    duel.tapSlot(3);
    tap(duel, RESTING);
    expect(duel.atb.value).toBe(1.5);
    tap(duel, RESTING);
    tap(duel, RESTING);
    expect(duel.atb.value).toBe(1.5);
  });

  it('a charge drains while held, and pays its cost only when it goes off', () => {
    const duel = duelWith();
    duel.atb.value = 1;
    duel.tapSlot(0);
    duel.pressButton(0);
    run(duel, 1000);
    // nothing to start: half a bar a second out, the refill coming back in
    expect(duel.atb.value).toBeCloseTo(1 - 0.5 + 1000 / PLAYER.atb.refillMs, 1);
    const before = duel.atb.value;
    duel.releaseButton(0);
    expect(duel.atb.value).toBeCloseTo(before - CHARGE.atb);
  });

  it('refills with a technique on the button, as with nothing on it', () => {
    const duel = duelWith({ empty: true });
    duel.tapSlot(3);
    run(duel, PLAYER.atb.refillMs);
    expect(duel.atb.value).toBeCloseTo(1);
  });

  it('gives back a clean answer: a parry that lands costs nothing', () => {
    const duel = duelWith();
    run(duel, 1600);
    duel.tapSlot(1);
    expect(tap(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'answer', look: 'parry', refund: true });
    expect(duel.atb.value).toBe(3);
  });

  it('says on a slot what it costs, and when the bar falls short of it', () => {
    const duel = duelWith({ empty: true });
    expect(duel.slotView(1)).toEqual({ ready: true, casting: 0, cast: false, committed: false, taps: 0, cost: 2, short: true });
    duel.atb.value = 2;
    expect(duel.slotView(1).short).toBe(false);
  });

  describe('overspent', () => {
    it('locks the player out: the button does nothing until the bar refills to empty', () => {
      const duel = duelWith({ empty: true });
      duel.atb.value = 0.5;
      duel.tapSlot(3);
      expect(kinds(tap(duel, RESTING))).toEqual(['overspent', 'strike']);
      expect(duel.atb.locked).toBe(true);
      expect(duel.buttonMode).toBe('locked');
      // the triple strike's other taps wait out the lockout too
      expect(tap(duel, RESTING)).toEqual([{ kind: 'locked' }]);
      // locked out, it refills even with a technique on the button
      run(duel, PLAYER.atb.refillMs + 100);
      expect(duel.atb.locked).toBe(false);
      expect(kinds(tap(duel, OPENING))).toEqual(['strike']);
    });

    it('doubles every blow taken while locked out', () => {
      const duel = duelWith({ empty: true });
      duel.atb.value = -2;
      expect(run(duel, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 20 });
    });

    it('cuts a hold short: a sprint stops when it drains the bar below empty', () => {
      const duel = duelWith({ empty: true, loadout: [SPRINT] });
      duel.atb.value = 0.2;
      duel.tapSlot(4);
      expect(duel.pressButton(0)).toEqual([{ kind: 'sprint' }]);
      expect(duel.indicatorSpeed).toBe(300);
      expect(kinds(run(duel, 400))).toEqual(['overspent', 'sprint-end']);
      expect(duel.sprinting).toBe(false);
    });
  });

  it("can't be dodged by switching mid-charge", () => {
    const duel = duelWith();
    duel.tapSlot(0);
    duel.pressButton(0);
    run(duel, 200);
    expect(duel.tapSlot(2)).toEqual([]);
    expect(duel.tapSlot(0)).toEqual([]);
    expect(duel.committed?.slot).toBe(0);
  });
});

describe("the enemy's zones", () => {
  it('are four, at the diagonals, the same all round: a blow there lands, anywhere else misses', () => {
    const duel = duelWith();
    expect(duel.enemy.zones.map((zone) => zone.angle)).toEqual([45, 135, 225, 315]);
    duel.tapSlot(3);
    expect(tap(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4, crit: false });
    expect(kinds(tap(duel, 90))).toEqual(['miss']);
    expect(duel.enemy.health).toBe(96);
    run(duel, 1050);
    expect(duel.enemy.zones.map((zone) => zone.angle)).toEqual([45, 135, 225, 315]);
    expect(tap(duel, OPENING)[0]).toMatchObject({ kind: 'strike', damage: 4 });
  });

  it('crit in the band at their centre, wider with focus', () => {
    const duel = duelWith();
    duel.tapSlot(3);
    expect(tap(duel, 135)[0]).toMatchObject({ kind: 'strike', crit: true, damage: 8 });
    expect(tap(duel, 137)[0]).toMatchObject({ crit: false });
    const focused = duelWith({ passives: [passive({ kind: 'focus', multiplier: 2 })] });
    focused.tapSlot(3);
    expect(tap(focused, 137)[0]).toMatchObject({ crit: true });
  });
});

describe('enemy attacks', () => {
  it('take HP straight off when they land', () => {
    const duel = duelWith();
    expect(run(duel, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 10, blocked: false });
    expect(duel.health).toBe(PLAYER.health - 10);
  });

  it('do less with an armor passive', () => {
    const duel = duelWith({ passives: [passive({ kind: 'armor', reduction: 2 })] });
    expect(run(duel, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 8 });
  });

  it('let a tap still waiting to be told from a hold go off before the blow lands', () => {
    const duel = duelWith();
    duel.tapSlot(2);
    run(duel, 2450);
    duel.pressButton(POKE_EDGE);
    const events = run(duel, 100);
    expect(kinds(events)).toContain('answer');
    expect(kinds(events)).not.toContain('hurt');
  });

  describe('with several hits: a pattern', () => {
    /**
     * Poke as two hits on a 0.5s beat: on the ring at 1.5s and 1.62s
     * (`ARC_APPEAR_MS` apart), each growing out over `ARC_GROW_MS` (0.25s),
     * the last out at 1.87s; a second's countdown, then they land at 2.87s and 3.37s.
     */
    const twoBeat = () => enemy((def) => {
      def.behavior.rotation = [{ attack: attack('Poke', 10, (a) => a.hits.push({ offset: 90, width: 30, windupMs: 1500, damage: 10 })) }];
    });

    it('shows its hits quickly one after another, and counts down once the last is out', () => {
      const duel = duelWith({ foe: twoBeat() });
      run(duel, 1600);
      expect(duel.hits.map((hit) => [hit.revealAt, hit.landsAt])).toEqual([[1500, 2870], [1620, 3370]]);
      expect(duel.hits[0].pattern).toEqual({ name: 'Poke', announcedAt: 1000, countsFrom: 1870, startsAt: 2870 });
      expect(duel.hits[1].pattern).toBe(duel.hits[0].pattern);
    });

    it("can't answer a hit before it shows, nor past how far its arc has grown", () => {
      const duel = duelWith({ foe: twoBeat() });
      run(duel, 1600);
      duel.tapSlot(2);
      expect(kinds(tap(duel, 90))).toEqual(['miss']);
      run(duel, 50);
      // 30ms into growing: under a third of its 30°
      expect(kinds(tap(duel, 102))).toEqual(['miss']);
      expect(tap(duel, 90)[0]).toMatchObject({ kind: 'answer' });
    });

    it('lands its hits on their beat, whatever how quickly they showed', () => {
      const duel = duelWith({ foe: twoBeat() });
      const hurts: number[] = [];
      for (let t = 0; t < 3500; t += 50) for (const e of duel.tick(50)) if (e.kind === 'hurt') hurts.push(duel.clock);
      // on the first 50ms frames at or past 2.87s and 3.37s: still the 0.5s beat
      expect(hurts).toEqual([2900, 3400]);
    });
  });
});

describe('blows', () => {
  it('pass through attacks: one in an arc lands on the zone under it, and the attack still comes', () => {
    // Poke over the zone at 45°
    const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation = [{ attack: attack('Poke', 10, (a) => (a.hits[0].offset = 45)) }])) });
    run(duel, 1600);
    duel.tapSlot(3);
    expect(tap(duel, 50)[0]).toMatchObject({ kind: 'strike', damage: 4 });
    expect(duel.hits[0].answered).toBe(false);
    expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 10 });
  });

  it('miss in an arc with no zone under it', () => {
    const duel = duelWith();
    run(duel, 1600);
    duel.tapSlot(3);
    expect(kinds(tap(duel, POKE_EDGE))).toEqual(['miss']);
    expect(kinds(run(duel, 1000))).toContain('hurt');
  });
});

describe('techniques', () => {
  it('a triple strike gives three taps, each a blow', () => {
    const duel = duelWith();
    duel.tapSlot(3);
    expect(duel.committed?.usesLeft).toBe(3);
    expect(tap(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4 });
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(tap(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4 });
    // used up, it comes off the button, paid for once
    expect(duel.committed).toBeNull();
    expect(duel.atb.value).toBe(3 - TRIPLE.atb);
  });

  it('a technique comes off the button once used, back to evade and block', () => {
    const duel = duelWith();
    duel.tapSlot(1);
    tap(duel, 0);
    expect(duel.committed).toBeNull();
    expect(duel.buttonMode).toBe('idle');
  });

  it('a parry deals nothing; one that misses is paid for', () => {
    const duel = duelWith();
    duel.tapSlot(1);
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.atb.value).toBe(1);
  });

  it('a parry on the button spins the indicator faster until it comes off: taken off, or used', () => {
    const duel = duelWith();
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    duel.tapSlot(1);
    expect(duel.indicatorSpeed).toBe(280);
    run(duel, 500);
    expect(duel.indicator).toBeCloseTo(140);
    duel.tapSlot(1);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    duel.tapSlot(1);
    tap(duel, 0);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });

  it('a charge builds while held and lands heavy where it is let go', () => {
    const duel = duelWith();
    duel.tapSlot(0);
    expect(kinds(duel.pressButton(0))).toEqual(['charge']);
    run(duel, 1200);
    expect(duel.charge).toBe(1);
    // Poke has opened its zone by now
    expect(duel.releaseButton(OPENING)[0]).toMatchObject({ kind: 'strike', charged: true, damage: 30 });
    expect(duel.committed).toBeNull();
  });

  it('a charge builds exponentially, and speeds the indicator up as it does', () => {
    const duel = duelWith();
    duel.tapSlot(0);
    duel.pressButton(0);
    run(duel, 600);
    expect(duel.indicatorSpeed).toBeGreaterThan(PLAYER.indicatorSpeed);
    expect(duel.indicatorSpeed).toBeLessThan((PLAYER.indicatorSpeed + 360) / 2);
    const [strike] = duel.releaseButton(RESTING);
    expect(strike.kind === 'strike' && strike.damage).toBeLessThan(18);
    expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });

  it("an evade makes a blow miss, however hard it hits; in its crit zone, it's free", () => {
    const crit = duelWith();
    run(crit, 1600);
    crit.tapSlot(2);
    expect(crit.indicatorSpeed).toBe(200);
    expect(tap(crit, POKE_CRIT)[0]).toMatchObject({ kind: 'answer', look: 'evade', crit: true, refund: true });
    expect(crit.atb.value).toBe(3);
    expect(kinds(run(crit, 1000))).not.toContain('hurt');
    const edge = duelWith();
    run(edge, 1600);
    edge.tapSlot(2);
    expect(tap(edge, POKE_EDGE)[0]).toMatchObject({ kind: 'answer', crit: false, refund: false });
    expect(edge.atb.value).toBe(2);
  });

  it('a flurry lands on a zone, slows the indicator, and hits again on every tap in it', () => {
    const duel = duelWith({ loadout: [FLURRY] });
    duel.tapSlot(3);
    const start = 135 - 10;
    expect(tap(duel, start)[0]).toMatchObject({ kind: 'strike', damage: 3 });
    expect(duel.committed?.zone).toBe(duel.enemy.zones[1]);
    expect(duel.indicatorSpeed).toBe(30);
    for (let i = 0; i < 5; i++) expect(tap(duel, start + i)[0]).toMatchObject({ kind: 'strike' });
    expect(duel.enemy.health).toBe(100 - 6 * 3);
  });

  it('a flurry ends when the indicator leaves its zone', () => {
    const left = duelWith({ loadout: [FLURRY] });
    left.tapSlot(3);
    left.indicator = 135;
    tap(left, 135);
    // 11° to the zone's edge at 30°/s
    expect(kinds(run(left, 500))).toContain('zone-end');
    expect(left.committed).toBeNull();
    expect(left.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
  });

  it('a flurry that misses is used up', () => {
    const duel = duelWith({ loadout: [FLURRY] });
    duel.tapSlot(3);
    expect(kinds(tap(duel, 0))).toEqual(['miss']);
    expect(duel.committed).toBeNull();
  });

  it('a deathblow slows the indicator, lands big on a crit band, and misses anywhere else', () => {
    const duel = duelWith({ loadout: [DEATHBLOW] });
    duel.tapSlot(3);
    expect(duel.indicatorSpeed).toBe(80);
    expect(tap(duel, 135)[0]).toMatchObject({ kind: 'strike', crit: true, damage: 28 });
    const other = duelWith({ loadout: [DEATHBLOW] });
    other.tapSlot(3);
    expect(kinds(tap(other, RESTING))).toEqual(['miss']);
  });

  it('a block with no time limit costs nothing to start, stays up while held, and drains the bar until it locks out', () => {
    const BLOCK: PlacedTechnique = { name: 'Block', description: '', cost: 0, slot: 0, atb: 0, atbPerSecond: 1, uses: { kind: 'once' }, hold: { kind: 'guard', takes: 0, counter: false } };
    const duel = duelWith({ loadout: [BLOCK] });
    duel.tapSlot(0);
    expect(kinds(duel.pressButton(0))).toEqual(['guard']);
    expect(duel.atb.value).toBe(3);
    // 1 a second out, the refill coming back in: still up after 2s
    run(duel, 2000);
    expect(duel.guarding).toBe(true);
    expect(duel.atb.value).toBeCloseTo(3 - 2 + 2000 / PLAYER.atb.refillMs, 1);
    // past empty: locked out, and it drops
    expect(kinds(run(duel, 6000))).toEqual(expect.arrayContaining(['overspent', 'guard-end']));
    expect(duel.guarding).toBe(false);
  });

  it('a shield is raised the moment the button goes down, blocks blows whole, and drops at its most', () => {
    const duel = duelWith({ loadout: [SHIELD] });
    run(duel, 1000);
    duel.tapSlot(1);
    expect(kinds(duel.pressButton(0))).toEqual(['guard']);
    expect(duel.guarding).toBe(true);
    expect(run(duel, 1600).find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true, damage: 0 });
    expect(duel.health).toBe(PLAYER.health);
    expect(kinds(run(duel, 500))).toContain('guard-end');
    expect(duel.guarding).toBe(false);
  });

  it('a riposte takes half, and strikes back at the zone nearest each blow blocked', () => {
    const duel = duelWith({ loadout: [RIPOSTE] });
    run(duel, 1000);
    duel.tapSlot(3);
    duel.pressButton(0);
    const events = run(duel, 1600);
    // the poke lands at 0°: half taken, and struck back at the nearest zone (45°) for 10
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true, damage: 5 });
    expect(events.find((e) => e.kind === 'strike')).toMatchObject({ damage: 10, arc: { angle: 45 } });
    expect(duel.enemy.health).toBe(90);
  });

  it('a sweep clears the ring', () => {
    const duel = duelWith({ loadout: [SWEEP] });
    run(duel, 1600);
    duel.tapSlot(2);
    expect(tap(duel, 180)[0]).toMatchObject({ kind: 'answer', look: 'sweep', hits: [expect.anything()] });
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });
});

describe("the enemy's pacing", () => {
  it('acts first once its opening wait is over', () => {
    expect(announcedAt(duelWith(), 3000)[0]).toBe(1000);
  });

  it('rests after the last action of a burst', () => {
    expect(announcedAt(duelWith(), 10000)).toEqual([1000, 7500]);
  });

  it('acts in bursts: a gap between its actions, a rest after the last', () => {
    const foe = enemy((def) => (def.behavior.pacing.actions = [2, 2]));
    // Poke lands at 2.5s; 2s later the next, landing at 6s; then a 5s rest
    expect(announcedAt(duelWith({ foe }), 12000)).toEqual([1000, 4500, 11000]);
  });

  it('ambushing the player, acts at once', () => {
    const duel = duelWith({ setup: { ambush: 'them' } });
    expect(announced(run(duel, 100))).toEqual(['Poke']);
  });

  it('takes its actives in its rotation, with its plain attacks', () => {
    const duel = duelWith({ techniques: [bigSwing()] });
    // the roll (0) takes the first: its actives come before its plain attacks
    expect(announced(run(duel, 1100))).toEqual(['Big Swing']);
  });

  describe('its rotation', () => {
    const VIGIL: EnemyEffect = { kind: 'stance', durationMs: 3000, breakCharge: 1, counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] } };

    /** What it does first at 1s, with Vigil and Big Swing besides Poke, `random` rolling `roll`. */
    const first = (rotation: RotationEntry[], roll = 0, change: (duel: Duel) => void = () => {}): string[] => {
      const foe = enemy((def) => def.behavior.rotation.push(...rotation));
      const duel = new Duel(rules({ foe, techniques: [technique(VIGIL, 'Vigil'), bigSwing()], ids: ['vigil', 'big-swing'] }), {}, () => roll);
      change(duel);
      return announced(run(duel, 1100));
    };

    it('picks by weight, its actives at 1 unless named', () => {
      // equal weights: the roll decides, in order (actives, then plain attacks)
      expect(first([], 0)).toEqual(['Vigil']);
      expect(first([], 0.5)).toEqual(['Big Swing']);
      expect(first([], 0.9)).toEqual(['Poke']);
      expect(first([{ use: 'big-swing', weight: 10 }], 0.2)).toEqual(['Big Swing']);
    });

    it('takes an entry only while its condition holds, by ID or by kind', () => {
      expect(first([{ use: 'stance', when: { hpBelow: 0.5 } }])).toEqual(['Big Swing']);
      expect(first([{ use: 'vigil', when: { hpBelow: 0.5 } }], 0, (d) => (d.enemy.health = 40))).toEqual(['Vigil']);
      expect(first([{ use: 'vigil', when: { playerHpBelow: 0.5 } }])).toEqual(['Big Swing']);
      // a later rule naming it is its fallback
      expect(first([{ use: 'vigil', when: { hpBelow: 0 } }, { use: 'vigil' }])).toEqual(['Vigil']);
    });

    it('sees the player holding the button', () => {
      const holding = first([{ use: 'vigil', when: { playerHolding: true } }], 0, (d) => {
        d.atb.value = 3;
        d.tapSlot(0);
        d.pressButton(0);
      });
      expect(holding).toEqual(['Vigil']);
      expect(first([{ use: 'vigil', when: { playerHolding: true } }])).toEqual(['Big Swing']);
    });

    it('falls back on its plain attacks when no active is allowed', () => {
      expect(first([{ use: 'stance', when: { hpBelow: 0.1 } }, { use: 'attack', when: { hpBelow: 0.1 } }])).toEqual(['Poke']);
    });
  });

  describe('its aim', () => {
    const aimed = (aim: EnemyAttackDef['aim'], change: (duel: Duel) => void = () => {}): number => {
      const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation = [{ attack: attack('Poke', 10, (a) => (a.aim = aim)) }])) });
      change(duel);
      const hits = run(duel, 1600).find((e) => e.kind === 'hits');
      return hits?.kind === 'hits' ? hits.hits[0].angle : NaN;
    };

    it('at the indicator, away from it, at random, or at the zone last struck', () => {
      // on the ring at 1.5s: aimed where the indicator is then
      const duel = duelWith();
      run(duel, 1500);
      expect(aimed('indicator')).toBeCloseTo(duel.indicator, 5);
      expect(aimed('away')).toBeCloseTo((duel.indicator + 180) % 360, 5);
      expect(aimed('random')).toBe(0);
      expect(aimed('last', (d) => {
        d.tapSlot(3);
        tap(d, RESTING);
      })).toBe(135);
    });
  });
});

describe("the enemy's techniques", () => {
  it('thorns lie on stretches of the ring placed each round', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'thorns', damagePerSecond: 5, bands: 2, width: [30, 30] })] });
    const { arcs } = duel.enemy.techniques[0];
    expect(arcs).toHaveLength(2);
    expect(arcs[0]).toEqual({ angle: 0, width: 30 });
    expect(duel.enemy.thornsAt(10)).toBe(5);
    expect(duel.enemy.thornsAt(90)).toBe(0);
  });

  it('thorns hurt only while the button is held over them', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'thorns', damagePerSecond: 5, bands: 1, width: [1, 1] })] });
    duel.enemy.techniques[0].arcs = [{ angle: 0, width: 360 }];
    duel.tapSlot(0);
    expect(kinds(duel.pressButton(0))).toEqual(['charge']);
    expect(kinds(run(duel, 1000))).toContain('thorns');
    expect(duel.health).toBeCloseTo(PLAYER.health - 5);
    duel.releaseButton(RESTING);
    run(duel, 500);
    expect(duel.health).toBeCloseTo(PLAYER.health - 5);
  });

  it('armor takes its reduction off a blow that comes down inside one of its bands', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'armor', reduction: 3, bands: 1, width: [20, 20] })] });
    duel.enemy.techniques[0].arcs = [{ angle: 130, width: 20 }];
    duel.tapSlot(3);
    expect(tap(duel, 127)[0]).toMatchObject({ kind: 'strike', damage: 1, armored: 3 });
    expect(tap(duel, 143)[0]).toMatchObject({ kind: 'strike', damage: 4, armored: 0 });
  });

  it('plate covers one of its sets of zones, and halves light blows there', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'plate', sets: [[0, 2]], heavyFrom: 20, takes: 0.5 })] });
    expect(duel.enemy.techniques[0].arcs).toEqual([{ angle: 45, width: 22 }, { angle: 225, width: 22 }]);
    duel.tapSlot(3);
    // a plated zone, off its crit band: half
    expect(tap(duel, 50)[0]).toMatchObject({ kind: 'strike', damage: 2, armored: 2 });
    // an open zone: whole
    expect(tap(duel, 140)[0]).toMatchObject({ kind: 'strike', damage: 4, armored: 0 });
  });

  it('plate lets a heavy blow through whole', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'plate', sets: [[0, 2]], heavyFrom: 4, takes: 0.5 })] });
    duel.tapSlot(3);
    expect(tap(duel, 50)[0]).toMatchObject({ kind: 'strike', damage: 4, armored: 0 });
  });

  it('honing changes the hits of the attacks it names, and no others', () => {
    const honing = technique({ kind: 'hone', attacks: { Poke: { offset: 90, windupMs: 500 } } });
    const duel = duelWith({ techniques: [honing] });
    run(duel, 1550);
    expect(duel.hits.map((hit) => [hit.angle, hit.landsAt])).toEqual([[90, 2000]]);

    const other = duelWith({ techniques: [technique({ kind: 'hone', attacks: { Jab: { offset: 90 } } })] });
    run(other, 1550);
    expect(other.hits.map((hit) => [hit.angle, hit.landsAt])).toEqual([[0, 2500]]);
  });

  it('honing can make one hit two, a pattern', () => {
    const twice = technique({ kind: 'hone', attacks: { Poke: { hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }, { offset: 90, width: 30, windupMs: 1500, damage: 10 }] } } });
    const duel = duelWith({ techniques: [twice] });
    run(duel, 1550);
    expect(duel.hits.map((hit) => hit.angle)).toEqual([0, 90]);
    expect(duel.hits[0].pattern).not.toBeNull();
  });

  it('a hit of a pattern can be a cast on its own', () => {
    const duel = duelWith({
      foe: enemy((def) => (def.behavior.rotation = [{ attack: attack('Poke', 10, (a) => a.hits.push({ offset: 90, width: 30, windupMs: 1500, damage: 10, cast: true })) }])),
    });
    run(duel, 1550);
    expect(duel.hits.map((hit) => hit.cast)).toEqual([false, true]);
  });

  it('a blow through a super-armored attack goes to the zone under it at half, and it still lands', () => {
    // over the zone at 45°
    const duel = duelWith({ techniques: [bigSwing((a) => {
      a.superArmor = 0.5;
      a.hits[0].offset = 45;
    })] });
    run(duel, 1600);
    duel.tapSlot(3);
    const events = tap(duel, 50);
    expect(kinds(events)).toEqual(['strike']);
    expect(events[0]).toMatchObject({ damage: 2, halved: true });
    expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 });
  });

  it('a super-armored attack can still be answered', () => {
    const duel = duelWith({ techniques: [bigSwing((a) => (a.superArmor = 0.5))] });
    run(duel, 1600);
    duel.tapSlot(2);
    expect(kinds(tap(duel, 5))).toEqual(['answer']);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  describe('a cast', () => {
    const castDuel = (offset = 0, loadout = LOADOUT) =>
      duelWith({
        loadout,
        techniques: [bigSwing((a) => {
          a.cast = true;
          a.hits[0].offset = offset;
        })],
      });

    it("can't be evaded: the evade misses and it lands", () => {
      const duel = castDuel();
      run(duel, 1600);
      expect(kinds(tap(duel, POKE_CRIT))).toEqual(['miss']);
      expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 });
    });

    it("can't be parried or swept", () => {
      const parried = castDuel();
      run(parried, 1600);
      parried.tapSlot(1);
      expect(kinds(tap(parried, POKE_EDGE))).toEqual(['miss']);
      expect(run(parried, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 });

      const swept = castDuel(0, [CHARGE, PARRY, SWEEP, TRIPLE]);
      run(swept, 1600);
      swept.tapSlot(2);
      expect(kinds(tap(swept, 90))).toEqual(['miss']);
      expect(run(swept, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 });
    });

    it("goes through a block whole, and the block doesn't pay for it", () => {
      const duel = castDuel();
      run(duel, 1600);
      duel.pressButton(90);
      run(duel, 300);
      expect(duel.guarding).toBe(true);
      const before = duel.atb.value;
      expect(run(duel, 800).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30, blocked: false });
      // only the block's drain (less the refill) came off the bar, not the blow's cost
      expect(before - duel.atb.value).toBeLessThan(1);
    });

    it('a blow inside its arc interrupts it and goes on to the zone under it', () => {
      // over the zone at 45°
      const duel = castDuel(45);
      run(duel, 1600);
      duel.tapSlot(3);
      const events = tap(duel, 50);
      expect(kinds(events)).toEqual(['interrupt', 'strike']);
      expect(events[1]).toMatchObject({ damage: 4 });
      expect(kinds(run(duel, 1000))).not.toContain('hurt');
    });

    it('a blow inside its arc off every zone interrupts it and still lands, plain, where it came down', () => {
      const duel = castDuel();
      run(duel, 1600);
      duel.tapSlot(3);
      const events = tap(duel, POKE_EDGE);
      expect(kinds(events)).toEqual(['interrupt', 'strike']);
      expect(events[1]).toMatchObject({ damage: 4, crit: false, arc: { angle: POKE_EDGE, width: 30 } });
      expect(duel.enemy.health).toBe(96);
      expect(kinds(run(duel, 1000))).not.toContain('hurt');
    });
  });

  describe('plate, built and broken', () => {
    const PLATE: EnemyEffect = { kind: 'plate', sets: [[0, 2]], heavyFrom: 20, takes: 0.5 };
    /** A replating cast, at 90°: it lands 1s after it's on the ring. */
    const SIGIL = attack('Sigil', 0, (a) => {
      a.cast = true;
      a.replate = true;
      a.hits[0].offset = 90;
    });

    it('a replating cast that lands plates an open zone, and hurts no one', () => {
      const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation = [{ attack: SIGIL }])), techniques: [technique(PLATE)] });
      const version = duel.enemy.lookVersion;
      const events = run(duel, 2600);
      expect(events.find((e) => e.kind === 'replate')).toMatchObject({ arc: { angle: 135, width: 22 } });
      expect(kinds(events)).not.toContain('hurt');
      expect(duel.enemy.plated).toBe(3);
      expect(duel.enemy.lookVersion).toBe(version + 1);
    });

    it('a blow inside a replating cast stops it', () => {
      const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation = [{ attack: SIGIL }])), techniques: [technique(PLATE)] });
      run(duel, 1600);
      duel.tapSlot(3);
      expect(kinds(tap(duel, 100))).toContain('interrupt');
      expect(kinds(run(duel, 1000))).not.toContain('replate');
      expect(duel.enemy.plated).toBe(2);
    });

    it('an enemy can wait to replate until it has fewer plates than it wants', () => {
      const foe = enemy((def) => (def.behavior.rotation = [{ attack: SIGIL, when: { platedBelow: 2 } }, { attack: attack('Poke') }]));
      const duel = duelWith({ foe, techniques: [technique(PLATE)] });
      expect(announced(run(duel, 1100))).toEqual(['Poke']);
      duel.enemy.sunder(45);
      expect(announced(run(duel, 7000))).toEqual(['Sigil']);
    });
  });

  describe("the player's spells", () => {
    /** Sunder, cast in a second, in slot 3. */
    const SUNDER: PlacedTechnique = { name: 'Sunder', description: '', cost: 0, slot: 3, atb: 1, cast: { ms: 1000 }, uses: { kind: 'once' }, tap: { kind: 'sunder', damage: 8, critDamage: 15 } };
    const spellDuel = (techniques: EnemyTechniqueDef[] = []) => duelWith({ loadout: [CHARGE, PARRY, EVADE, SUNDER], techniques });
    const PLATE = technique({ kind: 'plate', sets: [[0, 2]], heavyFrom: 20, takes: 0.5 });

    it('casts in its slot, paid for as it starts, while the button stays Evade and Block', () => {
      const duel = spellDuel();
      expect(duel.tapSlot(3)).toEqual([{ kind: 'cast', slot: 3 }]);
      expect(duel.atb.value).toBe(2);
      expect(duel.committed).toBeNull();
      run(duel, 500);
      expect(duel.slotView(3)).toMatchObject({ ready: false, casting: 0.5, cast: false, short: false });
      // casting, it can't go on the button, and tapping it does nothing
      expect(duel.tapSlot(3)).toEqual([]);
      expect(duel.action.name).toBe('Block');
    });

    it('cast, it goes on the button with nothing more to pay, and Sunder breaks the plate on the zone it hits and hurts, past it', () => {
      const duel = spellDuel([PLATE]);
      duel.tapSlot(3);
      expect(kinds(run(duel, 1000))).toContain('cast-ready');
      expect(duel.slotView(3)).toMatchObject({ ready: true, casting: 0, cast: true });
      const bar = duel.atb.value;
      expect(kinds(duel.tapSlot(3))).toEqual(['commit']);
      // the plated zone at 45°, off its crit band
      const events = tap(duel, 50);
      expect(duel.atb.value).toBe(bar);
      expect(events).toEqual([{ kind: 'sunder', arcs: [{ angle: 45, width: 22 }], damage: 8, crit: false, at: { angle: 45, width: 22 } }]);
      // only that zone's plate: the one at 225° stays
      expect(duel.enemy.techniques[0].arcs).toEqual([{ angle: 225, width: 22 }]);
      expect(duel.enemy.health).toBe(92);
      // used, it's gone: back to the button with nothing on it, and the slot can cast again
      expect(duel.spell).toBeNull();
      expect(duel.committed).toBeNull();
      expect(duel.slotView(3).ready).toBe(true);
    });

    it('taken off the button, it stays cast', () => {
      const duel = spellDuel();
      duel.tapSlot(3);
      run(duel, 1000);
      duel.tapSlot(3);
      expect(kinds(duel.tapSlot(3))).toEqual(['uncommit']);
      expect(duel.slotView(3).cast).toBe(true);
    });

    /** A duel with Sunder cast and on the button. */
    const sunderReady = (techniques: EnemyTechniqueDef[] = []) => {
      const duel = spellDuel(techniques);
      duel.tapSlot(3);
      run(duel, 1000);
      duel.tapSlot(3);
      return duel;
    };

    it('Sunder on an open zone breaks nothing, but still hurts', () => {
      const duel = sunderReady([PLATE]);
      expect(tap(duel, RESTING)).toMatchObject([{ kind: 'sunder', arcs: [], damage: 8 }]);
      expect(duel.enemy.plated).toBe(2);
      expect(duel.enemy.health).toBe(92);
      expect(duel.spell).toBeNull();
    });

    it("Sunder on a zone's crit band crits", () => {
      const duel = sunderReady([PLATE]);
      expect(tap(duel, 45)).toMatchObject([{ kind: 'sunder', arcs: [{ angle: 45, width: 22 }], damage: 15, crit: true }]);
    });

    it('Sunder off every zone misses, and is spent', () => {
      const duel = sunderReady([PLATE]);
      expect(tap(duel, 90)).toEqual([{ kind: 'miss' }]);
      expect(duel.enemy.plated).toBe(2);
      expect(duel.enemy.health).toBe(100);
      expect(duel.spell).toBeNull();
      expect(duel.committed).toBeNull();
    });

    it('Sunder inside a cast interrupts it, and lands, plain, even off every zone', () => {
      const duel = sunderReady([bigSwing((a) => (a.cast = true))]);
      run(duel, 600);
      // Big Swing's arc, at 0°, is on the ring: Sunder on its edge, off every zone
      expect(duel.hits).toHaveLength(1);
      const events = tap(duel, POKE_EDGE);
      expect(kinds(events)).toEqual(['interrupt', 'sunder']);
      expect(events[1]).toMatchObject({ arcs: [], damage: 8, crit: false, at: { angle: POKE_EDGE, width: 30 } });
      expect(kinds(run(duel, 1000))).not.toContain('hurt');
    });

    it('Sunder can win the round', () => {
      const duel = sunderReady();
      duel.enemy.health = 5;
      expect(kinds(tap(duel, RESTING))).toEqual(['sunder', 'end']);
      expect(duel.result).toBe('won');
    });

    it('losing HP breaks it while it casts', () => {
      const duel = spellDuel();
      run(duel, 1600);
      duel.tapSlot(3);
      const events = run(duel, 1000);
      expect(kinds(events)).toEqual(expect.arrayContaining(['hurt', 'fizzle']));
      expect(duel.spell).toBeNull();
      expect(duel.slotView(3)).toMatchObject({ ready: true, casting: 0 });
    });

    it('losing HP breaks it on the button too', () => {
      const duel = spellDuel();
      duel.tapSlot(3);
      run(duel, 1000);
      duel.tapSlot(3);
      expect(kinds(run(duel, 1600))).toContain('fizzle');
      expect(duel.committed).toBeNull();
      expect(duel.action.name).toBe('Block');
    });

    it('a blow blocked whole keeps it', () => {
      const duel = spellDuel();
      run(duel, 1600);
      duel.tapSlot(3);
      duel.pressButton(90);
      const events = run(duel, 1000);
      expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ damage: 0, blocked: true });
      expect(kinds(events)).not.toContain('fizzle');
      expect(duel.spell).not.toBeNull();
    });

    it("can't start casting while locked out", () => {
      const duel = spellDuel();
      duel.atb.spend(4);
      expect(duel.atb.locked).toBe(true);
      expect(duel.tapSlot(3)).toEqual([]);
      expect(duel.slotView(3).ready).toBe(false);
    });
  });

  const VIGIL: EnemyEffect = { kind: 'stance', durationMs: 3000, breakCharge: 1, counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] } };
  const stanceDuel = () => duelWith({ techniques: [technique(VIGIL)] });

  it('a stance is taken in place of an attack, and parries blows with one counter at a time', () => {
    const duel = stanceDuel();
    const events = run(duel, 1600);
    expect(events.find((e) => e.kind === 'stance')).toMatchObject({ name: 'Test', from: 1500, until: 4500 });
    duel.tapSlot(3);
    expect(kinds(tap(duel, 40))).toEqual(['parried', 'hits']);
    expect(duel.enemy.health).toBe(100);
    // clear of the counter's arc: parried, but no second counter while the first is on the ring
    expect(kinds(tap(duel, RESTING))).toEqual(['parried']);
    expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 12 });
    expect(run(duel, 2000).find((e) => e.kind === 'stance-end')).toMatchObject({ broken: false });
  });

  it('blows before the stance is up land as usual', () => {
    const duel = stanceDuel();
    run(duel, 1100);
    duel.tapSlot(3);
    expect(kinds(tap(duel, 40))).toEqual(['strike']);
  });

  it('a full charge breaks the stance and lands; a lesser one is parried', () => {
    const duel = stanceDuel();
    run(duel, 1600);
    duel.tapSlot(0);
    duel.pressButton(40);
    run(duel, 1300);
    const events = duel.releaseButton(40);
    expect(kinds(events)).toEqual(['stance-end', 'strike']);
    expect(duel.enemy.stance).toBeNull();
    const short = stanceDuel();
    run(short, 1600);
    short.tapSlot(0);
    short.pressButton(40);
    run(short, 400);
    expect(kinds(short.releaseButton(40))).toEqual(['parried', 'hits']);
  });

  it('a heal lands unless it is answered: the enemy gets HP back, the player takes nothing', () => {
    const tea = (change: (duel: Duel) => void = () => {}) => {
      const foe = enemy((def) => (def.behavior.rotation = [{ attack: attack('Tea', 0, (a) => (a.heal = 14)) }]));
      const duel = duelWith({ foe });
      duel.enemy.health = 50;
      change(duel);
      return { duel, events: run(duel, 2600) };
    };
    const drunk = tea();
    expect(drunk.events.find((e) => e.kind === 'enemy-heal')).toMatchObject({ heal: 14 });
    expect(drunk.duel.enemy.health).toBe(64);
    expect(drunk.duel.health).toBe(PLAYER.health);
    const evaded = tea((d) => {
      run(d, 1600);
      d.tapSlot(2);
      tap(d, POKE_EDGE);
    });
    expect(evaded.events.some((e) => e.kind === 'enemy-heal')).toBe(false);
    expect(evaded.duel.enemy.health).toBe(50);
  });

  it('momentum stacks with every blow that lands, speeding the enemy up, and cancelling one takes it away', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'momentum', perStack: 0.1, maxStacks: 3 })] });
    // Poke lands at 2.5s: a stack, and the rest after it 10% shorter (4.5s): the next at 7s
    run(duel, 2600);
    expect(duel.enemy.momentum).toBe(1);
    expect(duel.enemy.haste).toBeCloseTo(0.9);
    expect(announced(run(duel, 4500))).toEqual(['Poke']);
    run(duel, 500);
    duel.tapSlot(2);
    expect(tap(duel, duel.hits[0].angle + 5)[0]).toMatchObject({ kind: 'answer' });
    expect(duel.enemy.momentum).toBe(0);
  });

  it('momentum stops at its most stacks', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'momentum', perStack: 0.1, maxStacks: 2 })] });
    for (let i = 0; i < 4; i++) duel.enemy.hitLanded();
    expect(duel.enemy.momentum).toBe(2);
  });

  it('narrowing makes every hit narrower, so an answer near its edge misses', () => {
    const narrowed = duelWith({ techniques: [technique({ kind: 'narrow', multiplier: 0.6 })] });
    run(narrowed, 1600);
    const [hit] = narrowed.hits;
    expect(hit.width).toBeCloseTo(18);
    expect(hit.critWidth).toBeLessThanOrEqual(hit.width);
    narrowed.tapSlot(2);
    expect(kinds(tap(narrowed, POKE_EDGE))).toEqual(['miss']);
  });

  it('a draw is hidden until its last moments, with its own crit zone', () => {
    const duel = duelWith({ techniques: [bigSwing((a) => {
      a.hiddenMs = 700;
      a.hits[0].critWidth = 9;
    })] });
    run(duel, 1600);
    const [hit] = duel.hits;
    expect(hit.shownAt).toBe(1500);
    expect(hit.revealAt).toBe(1800);
    expect(hit.critWidth).toBe(9);
  });

  it('a crit answer on a hit that staggers puts off the next action', () => {
    const duel = duelWith({ techniques: [bigSwing((a) => {
      a.staggerMs = 2000;
      a.hits[0].critWidth = 9;
    })] });
    run(duel, 1600);
    duel.tapSlot(2);
    const events = tap(duel, 3);
    expect(events.find((e) => e.kind === 'answer')).toMatchObject({ crit: true });
    expect(events.find((e) => e.kind === 'stagger')).toMatchObject({ ms: 2000 });
    // it would have come at 7.5s (5s after the swing lands at 2.5s): staggered, at 9.5s
    expect(announcedAt(duel, 9000)[0]).toBe(9500);
  });

  const TEA: EnemyEffect = { kind: 'rest', durationMs: 3000, healPerSecond: 4, maxHeal: 10, flusterMs: 1500 };
  const restDuel = () => duelWith({ techniques: [technique(TEA)] });

  it('a rest is taken in place of an attack, healing until it ends, up to its most', () => {
    const duel = restDuel();
    duel.enemy.health = 50;
    expect(run(duel, 1600).find((e) => e.kind === 'rest')).toMatchObject({ name: 'Test', from: 1500, until: 4500 });
    run(duel, 900);
    expect(duel.enemy.health).toBeCloseTo(54, 0);
    expect(run(duel, 2100).find((e) => e.kind === 'rest-end')).toMatchObject({ interrupted: false, healed: 10 });
    expect(duel.enemy.health).toBeCloseTo(60);
  });

  it('a blow that lands interrupts the rest, and flusters the enemy', () => {
    const duel = restDuel();
    run(duel, 2000);
    duel.tapSlot(3);
    const events = tap(duel, RESTING);
    expect(kinds(events)).toEqual(['strike', 'rest-end']);
    expect(events[1]).toMatchObject({ interrupted: true });
    expect(duel.enemy.rest).toBeNull();
    // from 2s: a 5s rest, 1.5s more flustered: the next (the rest again) at 8.5s
    let at = 0;
    for (let t = 0; t < 7000 && !at; t += 50) if (duel.tick(50).some((e) => e.kind === 'rest')) at = duel.clock;
    expect(at).toBe(8500);
  });

  it('a turning cut jumps round the ring, and can only be answered once it has', () => {
    // starting over the zone at 45°
    const duel = duelWith({ techniques: [bigSwing((a) => {
      a.turn = { afterMs: 500, by: 180 };
      a.hits[0].offset = 45;
    })] });
    run(duel, 1600);
    const [hit] = duel.hits;
    expect(hit.angle).toBe(45);
    duel.tapSlot(2);
    // before it turns, an answer in its arc misses
    expect(kinds(tap(duel, 50))).toEqual(['miss']);
    expect(run(duel, 450).find((e) => e.kind === 'turn')).toMatchObject({ from: 45 });
    expect(hit.angle).toBe(225);
    expect(kinds(tap(duel, 230))).toContain('answer');
  });
});

describe('the end of a round', () => {
  it('is won when the enemy is down', () => {
    const duel = duelWith({ foe: enemy((def) => (def.health = 4)) });
    duel.tapSlot(3);
    expect(tap(duel, RESTING).at(-1)).toEqual({ kind: 'end', result: 'won' });
  });

  it('is lost when a blow takes the last HP', () => {
    const duel = duelWith({ setup: { health: 5 } });
    expect(run(duel, 2600).at(-1)).toEqual({ kind: 'end', result: 'lost' });
    expect(duel.health).toBe(0);
  });

  it('is fled', () => {
    expect(duelWith().flee()).toEqual([{ kind: 'end', result: 'fled' }]);
  });
});

describe('what the view asks', () => {
  it('says how each slot looks', () => {
    const duel = duelWith();
    expect(duel.slotView(2)).toEqual({ ready: true, casting: 0, cast: false, committed: false, taps: 0, cost: 1, short: false });
    duel.tapSlot(2);
    expect(duel.slotView(2)).toMatchObject({ ready: false, committed: true });
  });

  it('counts the taps left on a technique with several', () => {
    const duel = duelWith();
    duel.tapSlot(3);
    expect(duel.slotView(3).taps).toBe(3);
    tap(duel, 0);
    expect(duel.slotView(3).taps).toBe(2);
  });

  it('says what the button is doing', () => {
    const duel = duelWith({ loadout: [CHARGE, SHIELD] });
    expect(duel.buttonMode).toBe('idle');
    duel.tapSlot(1);
    expect(duel.buttonMode).toBe('technique');
    duel.pressButton(0);
    expect(duel.buttonMode).toBe('guard');
    duel.releaseButton(0);
    duel.tapSlot(0);
    duel.pressButton(0);
    expect(duel.buttonMode).toBe('charge');
  });
});
