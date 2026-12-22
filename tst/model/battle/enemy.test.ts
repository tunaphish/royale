/** The enemy's side of an HP bar (`enemy.ts`), played through a duel: its zones, attacks, pacing, rotation, aim and techniques. */
import { describe, expect, it, vi } from 'vitest';

// these tests are timed against a half-second announcement, whatever the game's is
vi.mock('../../../src/data/battle', async (importOriginal) => ({ ...(await importOriginal<object>()), ANNOUNCE_MS: 500 }));
import { Duel } from '../../../src/model/battle/duel';
import { PLAYER } from '../../../src/data/battle';
import type { EnemyAttackDef, EnemyEffect, EnemyTechniqueDef, RotationEntry } from '../../../src/model/battle/types';
import { CHARGE, EVADE, BLOCK, ATTACK, MAGIC, SPRINT, attack, enemy, technique, bigSwing, rules, duelWith, fill, run, pick, press, release, tap, magicAt, kinds, announced, announcedAt, RESTING, OPENING, POKE_EDGE, POKE_CRIT, TEST_PLAYER } from './duelFixtures';

describe("the enemy's zones", () => {
  it('are four, at the diagonals, the same all round: a blow there lands, anywhere else misses', () => {
    const duel = duelWith();
    expect(duel.enemy.zones.map((zone) => zone.angle)).toEqual([45, 135, 225, 315]);
    pick(duel, ATTACK);
    expect(tap(duel, RESTING)[0]).toMatchObject({ kind: 'strike', damage: 4, crit: false });
    expect(kinds(tap(duel, 90))).toEqual(['miss']);
    expect(duel.enemy.health).toBe(96);
    run(duel, 1050);
    expect(duel.enemy.zones.map((zone) => zone.angle)).toEqual([45, 135, 225, 315]);
    expect(tap(duel, OPENING)[0]).toMatchObject({ kind: 'strike', damage: 4 });
  });

  it('crit in the band at their centre', () => {
    const duel = duelWith();
    pick(duel, ATTACK);
    expect(tap(duel, 135)[0]).toMatchObject({ kind: 'strike', crit: true, damage: 8 });
    expect(tap(duel, 137)[0]).toMatchObject({ crit: false });
  });
});

describe('enemy attacks', () => {
  it('take HP straight off when they land', () => {
    const duel = duelWith();
    expect(run(duel, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 10, blocked: false });
    expect(duel.health).toBe(PLAYER.health - 10);
  });

  it('can be evaded up to the moment they land', () => {
    const duel = duelWith();
    run(duel, 2450);
    pick(duel, EVADE);
    expect(kinds(press(duel, POKE_EDGE))).toEqual(['evade']);
    expect(kinds(run(duel, 100))).not.toContain('hurt');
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
      pick(duel, EVADE);
      expect(kinds(tap(duel, 90))).toEqual(['miss']);
      run(duel, 50);
      // 30ms into growing: under a third of its 30°
      expect(kinds(tap(duel, 102))).toEqual(['miss']);
      expect(tap(duel, 90)[0]).toMatchObject({ kind: 'evade' });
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

    it('waits `delayMs` once an entry\'s condition holds, and `cooldownMs` after taking it', () => {
      const rule = { attack: attack('Slow', 0), when: { hpBelow: 0.5 }, delayMs: 3000, cooldownMs: 6000, weight: 1e9 };
      const foe = enemy((def) => {
        def.behavior.rotation = [{ attack: attack('Poke', 0) }, rule];
        def.behavior.pacing = { actions: [1, 1], gapMs: [0, 0], restMs: [0, 0] };
      });
      const duel = new Duel(rules({ foe }), {}, () => 0.5);
      const names = () => announced(run(duel, 2900));
      expect(names()).not.toContain('Slow');
      duel.enemy.health = 40;
      expect(names()).not.toContain('Slow');
      const after = announced(run(duel, 5900));
      expect(after.filter((name) => name === 'Slow')).toHaveLength(1);
      expect(after.length).toBeGreaterThan(1);
      expect(announced(run(duel, 6000))).toContain('Slow');
    });

    it('takes an entry only while its condition holds, by ID or by kind', () => {
      expect(first([{ use: 'stance', when: { hpBelow: 0.5 } }])).toEqual(['Big Swing']);
      expect(first([{ use: 'vigil', when: { hpBelow: 0.5 } }], 0, (d) => (d.enemy.health = 40))).toEqual(['Vigil']);
      expect(first([{ use: 'vigil', when: { playerHpBelow: 0.5 } }])).toEqual(['Big Swing']);
      // a later rule naming it is its fallback
      expect(first([{ use: 'vigil', when: { hpBelow: 0 } }, { use: 'vigil' }])).toEqual(['Vigil']);
    });

    it('sees the player holding a slot', () => {
      const holding = first([{ use: 'vigil', when: { playerHolding: true } }], 0, (d) => {
        fill(d);
        pick(d, CHARGE);
        press(d, 0);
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
        pick(d, ATTACK);
        tap(d, RESTING);
      })).toBe(135);
    });
  });
});

describe("the enemy's techniques", () => {
  it('thorns lie on stretches of the ring placed each HP bar', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'thorns', damagePerSecond: 5, bands: 2, width: [30, 30] })] });
    const { arcs } = duel.enemy.techniques[0];
    expect(arcs).toHaveLength(2);
    // each in its own half of the ring, from a random start: never overlapping
    expect(arcs).toEqual([{ angle: 0, width: 30 }, { angle: 180, width: 30 }]);
    expect(duel.enemy.thornsAt(10)).toBe(5);
    expect(duel.enemy.thornsAt(90)).toBe(0);
  });

  it('a replating cast that lands lays back a stretch of thorns Magic broke, clear of the rest', () => {
    const restring = attack('Restring', 0, (a) => {
      a.cast = true;
      a.replate = true;
    });
    const foe = enemy((def) => (def.behavior.rotation = [{ attack: restring, when: { plateOpen: true } }, { attack: attack('Poke') }]));
    const duel = duelWith({ foe, techniques: [technique({ kind: 'thorns', damagePerSecond: 5, bands: 3, width: [45, 45] })] });
    expect(announced(run(duel, 1100))).toEqual(['Poke']);
    duel.enemy.sunder(duel.enemy.techniques[0].arcs[0].angle);
    expect(duel.enemy.built).toBe(2);
    expect(kinds(run(duel, 9000))).toContain('replate');
    const { arcs } = duel.enemy.techniques[0];
    expect(arcs).toHaveLength(3);
    for (const [i, a] of arcs.entries()) {
      for (const b of arcs.slice(i + 1)) {
        const apart = Math.abs(a.angle - b.angle) % 360;
        expect(Math.min(apart, 360 - apart)).toBeGreaterThanOrEqual(45 + 15);
      }
    }
  });

  it('thorns hurt only while a slot is held over them', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'thorns', damagePerSecond: 5, bands: 1, width: [1, 1] })] });
    duel.enemy.techniques[0].arcs = [{ angle: 0, width: 360 }];
    pick(duel, CHARGE);
    expect(kinds(press(duel, 0))).toEqual(['charge']);
    expect(kinds(run(duel, 1000))).toContain('thorns');
    expect(duel.health).toBeCloseTo(PLAYER.health - 5);
    release(duel, RESTING);
    run(duel, 500);
    expect(duel.health).toBeCloseTo(PLAYER.health - 5);
  });

  it('armor takes its reduction off a blow that comes down inside one of its bands', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'armor', reduction: 3, bands: 1, width: [20, 20] })] });
    duel.enemy.techniques[0].arcs = [{ angle: 130, width: 20 }];
    pick(duel, ATTACK);
    expect(tap(duel, 127)[0]).toMatchObject({ kind: 'strike', damage: 1, armored: 3 });
    expect(tap(duel, 143)[0]).toMatchObject({ kind: 'strike', damage: 4, armored: 0 });
  });

  it('plate covers one of its sets of zones, and halves light blows there', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'plate', sets: [[0, 2]], heavyFrom: 20, takes: 0.5 })] });
    expect(duel.enemy.techniques[0].arcs).toEqual([{ angle: 45, width: 22 }, { angle: 225, width: 22 }]);
    pick(duel, ATTACK);
    // a plated zone, off its crit band: half
    expect(tap(duel, 50)[0]).toMatchObject({ kind: 'strike', damage: 2, armored: 2 });
    // an open zone: whole
    expect(tap(duel, 140)[0]).toMatchObject({ kind: 'strike', damage: 4, armored: 0 });
  });

  it('plate lets a heavy blow through whole', () => {
    const duel = duelWith({ techniques: [technique({ kind: 'plate', sets: [[0, 2]], heavyFrom: 4, takes: 0.5 })] });
    pick(duel, ATTACK);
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

  /** Shadow Partner's, on the fixtures' Poke: 0.45s after the attack, turned as far as the indicator runs meanwhile. */
  const ECHO: EnemyEffect = { kind: 'echo', attacks: ['Poke'], delayMs: 450, leadMs: 0, indicatorSpeed: 160, share: 0.5 };

  it("an echo plays an attack over after it, turned with the indicator, at its share of the damage, drawn as its shadow's", () => {
    const duel = duelWith({ techniques: [technique(ECHO)] });
    run(duel, 1550);
    // one hit made a pattern of two: its arcs out by 1870, the first landing a wind-up later, the shadow 450ms after,
    // 72° on (160°/s for 0.45s)
    expect(duel.hits.map((hit) => [hit.angle, hit.damage, hit.landsAt, hit.shadow])).toEqual([
      [0, 10, 2870, false],
      [72, 5, 3320, true],
    ]);
  });

  it('an echo with a lead turns its shadow short of where the indicator will be when it lands', () => {
    const duel = duelWith({ techniques: [technique({ ...ECHO, leadMs: 200 })] });
    run(duel, 1550);
    // 0.45s less 0.2s at 160°/s: 40° on
    expect(duel.hits.map((hit) => hit.angle)).toEqual([0, 40]);
  });

  it('an echo leaves the attacks it doesn\'t name alone', () => {
    const duel = duelWith({ techniques: [technique({ ...ECHO, attacks: ['Jab'] })] });
    run(duel, 1550);
    expect(duel.hits.map((hit) => hit.shadow)).toEqual([false]);
  });

  it('an echo follows honing: the hits honed in are echoed too, after the last of them', () => {
    const twice = technique({ kind: 'hone', attacks: { Poke: { hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }, { offset: 90, width: 30, windupMs: 1500, damage: 10, cast: true }] } } });
    const duel = duelWith({ techniques: [twice, technique(ECHO)] });
    run(duel, 1550);
    expect(duel.hits.map((hit) => [hit.angle, hit.cast, hit.shadow])).toEqual([
      [0, false, false],
      [90, true, false],
      // 0.5s between the first and last, then 0.45s: 0.95s, 152° on
      [152, false, true],
      [242, true, true],
    ]);
  });

  it('a blow and its shadow are answered in turn, each on its own arc', () => {
    const duel = duelWith({ techniques: [technique(ECHO)] });
    run(duel, 2300);
    tap(duel, 0);
    expect(duel.hits.map((hit) => hit.answered)).toEqual([true, false]);
    tap(duel, 72);
    expect(duel.hits.map((hit) => hit.answered)).toEqual([true, true]);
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
    pick(duel, ATTACK);
    const events = tap(duel, 50);
    expect(kinds(events)).toEqual(['strike']);
    expect(events[0]).toMatchObject({ damage: 2, halved: true });
    expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 });
  });

  it('a super-armored attack can still be answered', () => {
    const duel = duelWith({ techniques: [bigSwing((a) => (a.superArmor = 0.5))] });
    run(duel, 1600);
    pick(duel, EVADE);
    expect(kinds(tap(duel, 5))).toEqual(['evade']);
    expect(kinds(run(duel, 1000))).not.toContain('hurt');
  });

  describe('a cast', () => {
    const castDuel = (offset = 0) =>
      duelWith({
        // one light blow (4) is enough to interrupt it
        techniques: [bigSwing((a) => {
          a.cast = true;
          a.hits[0].offset = offset;
          a.hits[0].threshold = 4;
        })],
      });

    it("can't be evaded: the evade misses and it lands", () => {
      const duel = castDuel();
      run(duel, 1600);
      expect(kinds(tap(duel, POKE_CRIT))).toEqual(['miss']);
      expect(run(duel, 1000).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 });
    });

    it('takes blows toward its threshold, and is interrupted once they reach it', () => {
      const duel = duelWith({ techniques: [bigSwing((a) => (a.cast = true))] });
      run(duel, 1600);
      pick(duel, ATTACK);
      // the player's threshold (12): three light blows
      expect(tap(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'cast-hit', taken: 4, threshold: 12 });
      expect(tap(duel, POKE_EDGE)[0]).toMatchObject({ kind: 'cast-hit', taken: 8 });
      expect(kinds(tap(duel, POKE_EDGE))).toEqual(['interrupt', 'strike']);
      expect(kinds(run(duel, 1000))).not.toContain('hurt');
    });

    it("can be blocked, like any blow: what gets through hurts, and the block pays only its drain", () => {
      const duel = castDuel();
      run(duel, 1600);
      pick(duel, BLOCK);
      press(duel, 90);
      run(duel, 300);
      expect(duel.blocking).toBe(true);
      const before = duel.stances[0].atb.value;
      expect(run(duel, 800).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 - PLAYER.block.reduction, blocked: true });
      // only the block's drain (less the refill) came off the bar, not the blow's cost
      expect(before - duel.stances[0].atb.value).toBeLessThan(1);
    });

    it('a blow inside its arc interrupts it and goes on to the zone under it', () => {
      // over the zone at 45°
      const duel = castDuel(45);
      run(duel, 1600);
      pick(duel, ATTACK);
      const events = tap(duel, 50);
      expect(kinds(events)).toEqual(['interrupt', 'strike']);
      expect(events[1]).toMatchObject({ damage: 4 });
      expect(kinds(run(duel, 1000))).not.toContain('hurt');
    });

    it('a blow inside its arc off every zone interrupts it and still lands, plain, where it came down', () => {
      const duel = castDuel();
      run(duel, 1600);
      pick(duel, ATTACK);
      const events = tap(duel, POKE_EDGE);
      expect(kinds(events)).toEqual(['interrupt', 'strike']);
      expect(events[1]).toMatchObject({ damage: 4, crit: false, arc: { angle: POKE_EDGE, width: 30 } });
      expect(duel.enemy.health).toBe(96);
      expect(kinds(run(duel, 1000))).not.toContain('hurt');
    });
  });

  describe('a warded cast (Arcane Ward)', () => {
    // a 30° cast centred at 0°: the ward covers its first 22.5° (-15° to 7.5°), the indicator's way; open from 7.5° to 15°
    const WARD = technique({ kind: 'ward', share: 0.75 });
    const wardDuel = () => duelWith({ techniques: [bigSwing((a) => {
      a.cast = true;
      a.hits[0].threshold = 4;
    }), WARD] });

    it('is warded over the part of its arc the indicator gets to first', () => {
      const duel = wardDuel();
      run(duel, 1600);
      expect(duel.hits[0]).toMatchObject({ ward: 0.75, wardBroken: false });
    });

    it('a blow on the ward breaks it and lands, but the cast goes on; a second blow interrupts it', () => {
      const duel = wardDuel();
      run(duel, 1600);
      pick(duel, ATTACK);
      const first = tap(duel, -5);
      expect(kinds(first)).toEqual(['ward-break', 'strike']);
      expect(first[0]).toMatchObject({ at: { angle: 356.25, width: 22.5 } });
      expect(duel.hits[0]).toMatchObject({ wardBroken: true, answered: false });
      const second = tap(duel, -5);
      expect(kinds(second)).toEqual(['interrupt', 'strike']);
      expect(kinds(run(duel, 1000))).not.toContain('hurt');
    });

    it('a blow on the open part interrupts it at once', () => {
      const duel = wardDuel();
      run(duel, 1600);
      pick(duel, ATTACK);
      expect(kinds(tap(duel, POKE_EDGE))).toEqual(['interrupt', 'strike']);
      expect(kinds(run(duel, 1000))).not.toContain('hurt');
    });

    it('left alone, it lands whole', () => {
      const duel = wardDuel();
      expect(run(duel, 2600).find((e) => e.kind === 'hurt')).toMatchObject({ damage: 30 });
    });

    it('Magic breaks one layer, like any blow', () => {
      const duel = wardDuel();
      run(duel, 1600);
      expect(kinds(magicAt(duel, -5))).toEqual(['ward-break', 'magic']);
      expect(duel.hits[0]).toMatchObject({ wardBroken: true, answered: false });
    });

    it("leaves the enemy's other attacks alone", () => {
      const duel = duelWith({ techniques: [bigSwing(), WARD] });
      run(duel, 1600);
      expect(duel.hits[0].ward).toBe(0);
    });
  });

  describe('wells (Gravity Well)', () => {
    const WELL = technique({ kind: 'well', multiplier: 0.5, bands: 2, width: [40, 40] });

    it('lie on stretches of the ring placed each HP bar, and slow the indicator inside them', () => {
      const duel = duelWith({ techniques: [WELL] });
      expect(duel.enemy.techniques[0].arcs).toEqual([{ angle: 0, width: 40 }, { angle: 180, width: 40 }]);
      duel.indicator = 10;
      expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed / 2);
      duel.indicator = 90;
      expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
    });

    it('slow a sprint too', () => {
      const duel = duelWith({ techniques: [WELL] });
      duel.indicator = 10;
      pick(duel, SPRINT);
      press(duel, 10);
      run(duel, 50);
      expect(duel.hold?.def.kind).toBe('sprint');
      expect(duel.indicatorSpeed).toBe(150);
    });

    it('Magic inside one takes it off for the HP bar', () => {
      const duel = duelWith({ techniques: [WELL] });
      expect(duel.enemy.sunder(10)).toEqual([{ angle: 0, width: 40 }]);
      duel.indicator = 10;
      expect(duel.indicatorSpeed).toBe(PLAYER.indicatorSpeed);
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
      duel.enemy.sunder(45);
      const version = duel.enemy.lookVersion;
      const events = run(duel, 2600);
      expect(events.find((e) => e.kind === 'replate')).toMatchObject({ arc: { angle: 45, width: 22 } });
      expect(kinds(events)).not.toContain('hurt');
      expect(duel.enemy.plated).toBe(2);
      expect(duel.enemy.lookVersion).toBe(version + 1);
    });

    it('plates no more zones than its set holds', () => {
      const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation = [{ attack: SIGIL }])), techniques: [technique(PLATE)] });
      const events = run(duel, 2600);
      expect(events.find((e) => e.kind === 'replate')).toMatchObject({ arc: null });
      expect(duel.enemy.plated).toBe(2);
      expect(duel.enemy.plateRoom).toBe(0);
    });

    it('an enemy can wait to replate until one of its plates is down', () => {
      const foe = enemy((def) => (def.behavior.rotation = [{ attack: SIGIL, when: { plateOpen: true } }, { attack: attack('Poke') }]));
      const duel = duelWith({ foe, techniques: [technique(PLATE)] });
      expect(announced(run(duel, 1100))).toEqual(['Poke']);
      duel.enemy.sunder(45);
      expect(duel.enemy.plateRoom).toBe(1);
      expect(announced(run(duel, 7000))).toEqual(['Sigil']);
    });

    it('a blow inside a replating cast stops it', () => {
      const duel = duelWith({ foe: enemy((def) => (def.behavior.rotation = [{ attack: SIGIL }])), techniques: [technique(PLATE)] });
      run(duel, 1600);
      pick(duel, ATTACK);
      // its threshold is the player's, 12: three light blows
      for (let i = 0; i < 2; i++) tap(duel, 100);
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

  const VIGIL: EnemyEffect = { kind: 'stance', durationMs: 3000, breakCharge: 1, counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] } };
  const stanceDuel = () => duelWith({ techniques: [technique(VIGIL)] });

  it('a stance is taken in place of an attack, and parries blows with one counter at a time', () => {
    const duel = stanceDuel();
    const events = run(duel, 1600);
    expect(events.find((e) => e.kind === 'stance')).toMatchObject({ name: 'Test', from: 1500, until: 4500 });
    pick(duel, ATTACK);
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
    pick(duel, ATTACK);
    expect(kinds(tap(duel, 40))).toEqual(['strike']);
  });

  it('a full charge breaks the stance and lands; a lesser one is parried', () => {
    const duel = stanceDuel();
    run(duel, 1600);
    pick(duel, CHARGE);
    press(duel, 40);
    run(duel, 1300);
    const events = release(duel, 40);
    expect(kinds(events)).toEqual(['stance-end', 'strike']);
    expect(duel.enemy.stance).toBeNull();
    const short = stanceDuel();
    run(short, 1600);
    pick(short, CHARGE);
    press(short, 40);
    run(short, 400);
    expect(kinds(release(short, 40))).toEqual(['parried', 'hits']);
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
      pick(d, EVADE);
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
    pick(duel, EVADE);
    expect(tap(duel, duel.hits[0].angle + 5)[0]).toMatchObject({ kind: 'evade' });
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
    pick(narrowed, EVADE);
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

  it('a crit evade on a hit that dazes puts off the next action', () => {
    const duel = duelWith({ techniques: [bigSwing((a) => {
      a.dazeMs = 2000;
      a.hits[0].critWidth = 9;
    })] });
    run(duel, 1600);
    pick(duel, EVADE);
    const events = tap(duel, 3);
    expect(events.find((e) => e.kind === 'evade')).toMatchObject({ crit: true });
    expect(events.find((e) => e.kind === 'daze')).toMatchObject({ ms: 2000 });
    // it would have come at 7.5s (5s after the swing lands at 2.5s): dazed, at 9.5s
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
    pick(duel, ATTACK);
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
    pick(duel, EVADE);
    // before it turns, an answer in its arc misses
    expect(kinds(tap(duel, 50))).toEqual(['miss']);
    expect(run(duel, 450).find((e) => e.kind === 'turn')).toMatchObject({ from: 45 });
    expect(hit.angle).toBe(225);
    expect(kinds(tap(duel, 230))).toContain('evade');
  });
});

describe('curses (the witch)', () => {
  // Poke (10, 30° wide) is on the ring at 1.5s, at 0°, and lands at 2.5s; the next is announced at 7.5s
  const LEADEN = technique({ kind: 'curse', curse: { kind: 'leaden', refill: 0.7 }, attacks: ['Poke'], width: 30 });
  const JINX = technique({ kind: 'curse', curse: { kind: 'jinx', blockDrain: 2 }, attacks: ['Poke'], width: 30 });
  const SEALED = technique({ kind: 'curse', curse: { kind: 'sealed' }, attacks: ['Poke'], width: 30 });
  const SEEP = technique({ kind: 'seep' });

  /** Holds Block through Poke landing. */
  const blockPoke = (duel: Duel) => {
    run(duel, 2000);
    pick(duel, BLOCK);
    press(duel, 200);
    const events = run(duel, 600);
    release(duel, 200);
    return events;
  };

  it('a cursing hit that hurts puts its sigil on the ring where it landed', () => {
    const duel = duelWith({ techniques: [LEADEN] });
    const version = duel.enemy.lookVersion;
    const events = run(duel, 2600);
    expect(kinds(events)).toEqual(expect.arrayContaining(['hurt', 'curse']));
    expect(events.find((e) => e.kind === 'curse')).toMatchObject({ curse: 'leaden', arc: { angle: 0, width: 30 } });
    expect(duel.enemy.techniques[0].arcs).toEqual([{ angle: 0, width: 30 }]);
    expect(duel.enemy.lookVersion).toBe(version + 1);
  });

  it("an attack it doesn't name doesn't curse", () => {
    const duel = duelWith({ techniques: [technique({ kind: 'curse', curse: { kind: 'sealed' }, attacks: ['Jab'], width: 30 })] });
    expect(kinds(run(duel, 2600))).not.toContain('curse');
  });

  it('evaded, it puts nothing on', () => {
    const duel = duelWith({ techniques: [LEADEN, SEEP] });
    run(duel, 1600);
    pick(duel, EVADE);
    expect(kinds(tap(duel, POKE_EDGE))).toContain('evade');
    expect(kinds(run(duel, 1000))).not.toContain('curse');
    expect(duel.leaden).toBe(false);
  });

  it('blocked, it puts nothing on; with Hexed Touch (seep) it does', () => {
    const plain = duelWith({ techniques: [LEADEN] });
    const blocked = blockPoke(plain);
    expect(blocked.find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true });
    expect(kinds(blocked)).not.toContain('curse');

    const seeped = duelWith({ techniques: [LEADEN, SEEP] });
    const events = blockPoke(seeped);
    expect(events.find((e) => e.kind === 'hurt')).toMatchObject({ blocked: true });
    expect(kinds(events)).toContain('curse');
  });

  it("a cast's curse is kept off by a block too, unless it seeps", () => {
    const casting = (techniques: EnemyTechniqueDef[]) => duelWith({ foe: enemy((def) => (def.behavior.rotation = [{ attack: attack('Poke', 10, (a) => (a.cast = true)) }])), techniques });
    expect(kinds(blockPoke(casting([LEADEN])))).not.toContain('curse');
    expect(kinds(blockPoke(casting([LEADEN, SEEP])))).toContain('curse');
  });

  it('Leaden: the bar refills at its share of the speed while its sigil is up', () => {
    const duel = duelWith({ techniques: [LEADEN] });
    run(duel, 2600);
    expect(duel.leaden).toBe(true);
    duel.stances[0].atb.value = 0;
    run(duel, 1000);
    expect(duel.stances[0].atb.value).toBeCloseTo((1000 * 0.7) / TEST_PLAYER.atb.refillMs, 5);
  });

  it('Jinx: blocking drains twice as fast while its sigil is up', () => {
    const plain = duelWith();
    run(plain, 2600);
    pick(plain, BLOCK);
    press(plain, 200);
    run(plain, 1000);
    const jinxed = duelWith({ techniques: [JINX] });
    run(jinxed, 2600);
    expect(jinxed.jinxed).toBe(true);
    pick(jinxed, BLOCK);
    press(jinxed, 200);
    run(jinxed, 1000);
    // the same hold, held 1s: a bar more drained
    expect(plain.stances[0].atb.value - jinxed.stances[0].atb.value).toBeCloseTo(1, 5);
  });

  it('Sealed: the slot used last is sealed until the sigil is lifted', () => {
    const duel = duelWith({ techniques: [SEALED] });
    run(duel, 1600);
    pick(duel, ATTACK);
    tap(duel, RESTING);
    run(duel, 1000);
    expect(duel.slotView(0, ATTACK.slot).sealed).toBe(true);
    expect(duel.slotView(0, ATTACK.slot).ready).toBe(false);
    expect(tap(duel, RESTING)).toEqual([]);
    expect(duel.slotView(0, EVADE.slot).sealed).toBe(false);
  });

  it('Sealed with no slot used yet seals the active stance\'s first that isnt a cast', () => {
    const duel = duelWith({ techniques: [SEALED], actions: [{ ...MAGIC, stance: 0, slot: 0 }, { ...BLOCK, slot: 1 }, { ...EVADE, slot: 2 }] });
    run(duel, 2600);
    expect(duel.slotView(0, 1).sealed).toBe(true);
  });

  it('Magic on the sigil lifts its curse; a slot sealed is free again', () => {
    const duel = duelWith({ techniques: [SEALED] });
    run(duel, 1600);
    pick(duel, ATTACK);
    tap(duel, RESTING);
    run(duel, 1000);
    expect(duel.slotView(0, ATTACK.slot).sealed).toBe(true);
    const events = magicAt(duel, 0);
    expect(events.find((e) => e.kind === 'magic')).toMatchObject({ arcs: [{ angle: 0, width: 30 }] });
    expect(duel.slotView(0, ATTACK.slot).sealed).toBe(false);
  });

  it('one sigil a curse: a new hit moves it', () => {
    const duel = duelWith({ foe: enemy((def) => (def.behavior.aim = 'indicator')), techniques: [LEADEN] });
    run(duel, 2600);
    const first = duel.enemy.techniques[0].arcs[0].angle;
    run(duel, 7000);
    expect(duel.enemy.techniques[0].arcs).toHaveLength(1);
    expect(duel.enemy.techniques[0].arcs[0].angle).not.toBeCloseTo(first, 0);
  });
});
