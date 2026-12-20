/** The player's side of a round (`duel.ts`): the button, the ATB bar, blows, techniques, spells. The enemy's side is `enemy.test.ts`. */
import { describe, expect, it, vi } from 'vitest';

// these tests are timed against a half-second announcement, whatever the game's is
vi.mock('../../../src/data/battle', async (importOriginal) => ({ ...(await importOriginal<object>()), ANNOUNCE_MS: 500 }));
import { PLAYER } from '../../../src/data/battle';
import type { EnemyTechniqueDef, PlacedTechnique } from '../../../src/model/battle/types';
import { CHARGE, PARRY, EVADE, TRIPLE, FLURRY, DEATHBLOW, SHIELD, RIPOSTE, SWEEP, SPRINT, passive, attack, enemy, technique, bigSwing, duelWith, run, tap, kinds, RESTING, OPENING, POKE_EDGE, POKE_CRIT } from './duelFixtures';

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
    expect(duel.slotView(1)).toEqual({ ready: true, casting: 0, cast: false, committed: false, taps: 0, cost: 2, short: true, sealed: false });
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

describe("the player's spells", () => {
  /** Sunder, cast in a second, in slot 3. */
  const SUNDER: PlacedTechnique = { name: 'Sunder', description: '', cost: 0, slot: 3, atb: 1, cast: { ms: 1000 }, uses: { kind: 'once' }, tap: { kind: 'sunder', damage: 8 } };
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
    expect(events).toEqual([{ kind: 'sunder', arcs: [{ angle: 45, width: 22 }], damage: 8, at: { angle: 45, width: 22 } }]);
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

  it("Sunder never crits: on a zone's crit band it deals its damage", () => {
    const duel = sunderReady([PLATE]);
    expect(tap(duel, 45)).toEqual([{ kind: 'sunder', arcs: [{ angle: 45, width: 22 }], damage: 8, at: { angle: 45, width: 22 } }]);
  });

  it('Sunder never misses: off every zone it still hurts, and is spent', () => {
    const duel = sunderReady([PLATE]);
    expect(tap(duel, 90)).toEqual([{ kind: 'sunder', arcs: [], damage: 8, at: { angle: 90, width: 16 } }]);
    expect(duel.enemy.plated).toBe(2);
    expect(duel.enemy.health).toBe(92);
    expect(duel.spell).toBeNull();
    expect(duel.committed).toBeNull();
  });

  it('Sunder in a stretch of thorns takes it off the ring for the round, and hurts', () => {
    const duel = sunderReady([technique({ kind: 'thorns', damagePerSecond: 5, bands: 2, width: [30, 30] })]);
    // the stretches at 0° and 180°: Sunder on the first's edge
    expect(tap(duel, 10)).toEqual([{ kind: 'sunder', arcs: [{ angle: 0, width: 30 }], damage: 8, at: { angle: 10, width: 16 } }]);
    expect(duel.enemy.techniques[0].arcs).toEqual([{ angle: 180, width: 30 }]);
    expect(duel.enemy.thornsAt(0)).toBe(0);
    expect(duel.enemy.thornsAt(180)).toBe(5);
    expect(duel.enemy.health).toBe(92);
  });

  it('Sunder in a stretch of armor takes it off the ring', () => {
    const duel = sunderReady([technique({ kind: 'armor', reduction: 3, bands: 1, width: [20, 20] })]);
    duel.enemy.techniques[0].arcs = [{ angle: 130, width: 20 }];
    expect(tap(duel, 127)).toMatchObject([{ kind: 'sunder', arcs: [{ angle: 130, width: 20 }], damage: 8 }]);
    expect(duel.enemy.techniques[0].arcs).toEqual([]);
  });

  it('Sunder where plate and thorns overlap breaks both', () => {
    const duel = sunderReady([PLATE, technique({ kind: 'thorns', damagePerSecond: 5, bands: 1, width: [30, 30] })]);
    duel.enemy.techniques[1].arcs = [{ angle: 50, width: 30 }];
    expect(tap(duel, 50)).toMatchObject([{ kind: 'sunder', arcs: [{ angle: 45, width: 22 }, { angle: 50, width: 30 }] }]);
  });

  it('Sunder inside a cast interrupts it, and lands, plain, even off every zone', () => {
    const duel = sunderReady([bigSwing((a) => (a.cast = true))]);
    run(duel, 600);
    // Big Swing's arc, at 0°, is on the ring: Sunder on its edge, off every zone
    expect(duel.hits).toHaveLength(1);
    const events = tap(duel, POKE_EDGE);
    expect(kinds(events)).toEqual(['interrupt', 'sunder']);
    expect(events[1]).toMatchObject({ arcs: [], damage: 8, at: { angle: POKE_EDGE, width: 30 } });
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
    expect(duel.slotView(2)).toEqual({ ready: true, casting: 0, cast: false, committed: false, taps: 0, cost: 1, short: false, sealed: false });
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
