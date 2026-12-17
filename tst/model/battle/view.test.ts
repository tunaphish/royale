import { describe, expect, it, vi } from 'vitest';

// these tests are timed against a half-second announcement, whatever the game's is
vi.mock('../../../src/data/battle', async (importOriginal) => ({ ...(await importOriginal<object>()), ANNOUNCE_MS: 500 }));
import { Duel } from '../../../src/model/battle/duel';
import { LIMBS, PLAYER } from '../../../src/data/battle';
import type { DuelRules, EnemyDef, EnemyTechniqueDef } from '../../../src/model/battle/types';
import { BADGE_BEYOND, BADGE_STEP, BattleViewModel, MARKER_BEYOND, announcementOf, badgePlaces, ringPlace, type Announcement } from '../../../src/model/battle/view';

const LETTER_MS = 30;

/**
 * A small enemy: with `random` at 0 its first attack (Poke) is announced at
 * 1s, on the ring at 1.5s and lands at 2.5s. It has a ward (on the left arm,
 * covering the right arm) and thorns on the same limb, online from the start.
 */
const enemy = (): EnemyDef => ({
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
    rotation: [{ name: 'Poke', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }] }],
    moves: [],
    picks: {},
  },
});

const TECHNIQUES: EnemyTechniqueDef[] = [
  { name: 'Ward', description: '', icon: '🛡️', limb: 'left-arm', breakDamage: 10, effect: { kind: 'ward', limbs: 3 } },
  { name: 'Thorns', description: '', icon: '🌿', limb: 'left-arm', breakDamage: 10, effect: { kind: 'thorns', damagePerSecond: 1, limbs: 2, spread: [5, 5] } },
];

const rules = (): DuelRules => ({ player: PLAYER, limbs: LIMBS, techniques: [], passives: [], enemy: enemy(), enemyTechniques: TECHNIQUES });
const duel = (): Duel => new Duel(rules(), {}, () => 0);

/** Runs the duel `ms` forward, a frame at a time. */
const run = (d: Duel, ms: number): void => {
  for (let t = 0; t < ms; t += 10) d.tick(10);
};

const fresh = (): Announcement => ({ name: null, kind: 'attack', revealed: 0 });

describe('ringPlace', () => {
  it('puts the top of the ring above its centre, as fractions of the stage', () => {
    // ring centred at (50, 48), radius 36 on a 100 × 100 stage
    expect(ringPlace(0, 0, 100, 100)).toEqual({ x: 0.5, y: expect.closeTo(0.12, 6) });
    expect(ringPlace(90, 10, 100, 100)).toEqual({ x: expect.closeTo(0.96, 6), y: expect.closeTo(0.48, 6) });
  });
});

describe('announcementOf', () => {
  it('announces nothing before the enemy acts', () => {
    expect(announcementOf(duel(), LETTER_MS, fresh())).toEqual({ name: null, kind: 'attack', revealed: 0 });
  });

  it('types an attack out on the battle clock until its hits are on the ring', () => {
    const d = duel();
    run(d, 1100);
    // 100ms in, at 30ms a letter
    expect(announcementOf(d, LETTER_MS, fresh())).toEqual({ name: 'Poke', kind: 'attack', revealed: 3 });
    run(d, 500);
    expect(announcementOf(d, LETTER_MS, fresh()).name).toBeNull();
  });

  it('types long names faster, so they finish within their share of the time', () => {
    const d = duel();
    run(d, 1000);
    d.enemy.announced!.attack = { ...d.enemy.announced!.attack, name: 'A very long attack name indeed' };
    run(d, 300);
    // 30 letters in 60% of 500ms: 10ms a letter
    const { name, revealed } = announcementOf(d, LETTER_MS, fresh());
    expect(revealed).toBe(Math.min(name!.length, 30));
  });

  it('shows an attack over a stance', () => {
    const counter = { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] };
    const vigil: EnemyTechniqueDef = { name: 'Vigil', description: '', icon: '👁️', limb: 'right-leg', breakDamage: 10, effect: { kind: 'stance', durationMs: 99999, cooldownMs: 99999, breakCharge: 1, counter } };
    const d = new Duel({ ...rules(), enemyTechniques: [vigil] }, {}, () => 0);
    run(d, 1000);
    expect(announcementOf(d, LETTER_MS, fresh())).toMatchObject({ name: 'Vigil', kind: 'stance' });
    d.enemy.announced = { attack: counter, at: d.clock, hitsAt: d.clock + 500 };
    expect(announcementOf(d, LETTER_MS, fresh())).toMatchObject({ name: 'Riposte', kind: 'attack' });
  });

  it('announces nothing once the fight is over', () => {
    const d = duel();
    run(d, 1100);
    d.flee();
    expect(announcementOf(d, LETTER_MS, fresh()).name).toBeNull();
  });
});

describe('BattleViewModel', () => {
  it('places nothing beside the ring before the stage has a size', () => {
    const d = duel();
    const view = new BattleViewModel(d, LETTER_MS);
    run(d, 1600);
    view.update(0, 0);
    expect(view.markers).toEqual([]);
    expect(view.badges[0]).toMatchObject({ x: 0, y: 0 });
  });

  it('counts down to each hit on the ring, and keeps the same countdowns while they hold', () => {
    const d = duel();
    const view = new BattleViewModel(d, LETTER_MS);
    run(d, 1600);
    view.update(400, 400);
    const [hit] = d.hits;
    const at = ringPlace(hit.angle, MARKER_BEYOND, 400, 400);
    expect(view.markers).toEqual([{ id: hit.id, name: 'Poke', big: false, x: at.x, y: at.y, shownAt: hit.shownAt, landsAt: hit.landsAt }]);
    const markers = view.markers;
    run(d, 100);
    view.update(400, 400);
    expect(view.markers).toBe(markers);
    // it lands: gone
    run(d, 1000);
    view.update(400, 400);
    expect(view.markers).toEqual([]);
  });

  it('moves the countdowns when the stage changes size', () => {
    const d = duel();
    const view = new BattleViewModel(d, LETTER_MS);
    run(d, 1600);
    view.update(400, 400);
    const markers = view.markers;
    view.update(400, 800);
    expect(view.markers).not.toBe(markers);
  });

  it("puts each enemy technique's badge beside its limb, further out for each on the same limb, online until it breaks", () => {
    const d = duel();
    const view = new BattleViewModel(d, LETTER_MS);
    view.update(400, 400);
    const round = (n: number) => Math.round(n * 1000) / 1000;
    const first = ringPlace(LIMBS['left-arm'].angle, BADGE_BEYOND, 400, 400);
    const second = ringPlace(LIMBS['left-arm'].angle, BADGE_BEYOND + BADGE_STEP, 400, 400);
    expect(view.badges[0]).toEqual({ online: true, stacks: 0, x: round(first.x), y: round(first.y) });
    expect(view.badges[1]).toMatchObject({ x: round(second.x), y: round(second.y) });
    d.enemy.damageLimb('left-arm', 10);
    view.update(400, 400);
    expect(view.badges.map((b) => b.online)).toEqual([false, false]);
  });

  it('places badges while preparing as in a round: beside each limb, further out for each after the first on it', () => {
    const round = (n: number) => Math.round(n * 1000) / 1000;
    const at = (limb: keyof typeof LIMBS, beyond: number) => {
      const p = ringPlace(LIMBS[limb].angle, beyond, 400, 600);
      return { x: round(p.x), y: round(p.y) };
    };
    expect(badgePlaces(['left-leg', 'right-arm', 'left-leg'], LIMBS, 400, 600)).toEqual([
      at('left-leg', BADGE_BEYOND), at('right-arm', BADGE_BEYOND), at('left-leg', BADGE_BEYOND + BADGE_STEP),
    ]);
  });

  it("changes the limbs' look in place, and its version only when it changes", () => {
    const d = duel();
    const view = new BattleViewModel(d, LETTER_MS);
    const { look } = view;
    const version = look.version;
    view.update(400, 400);
    expect(look.version).toBe(version);
    expect(look.warded['right-arm']).toBe(true);
    d.enemy.damageLimb('left-arm', 10);
    view.update(400, 400);
    expect(view.look).toBe(look);
    expect(look.warded['right-arm']).toBe(false);
    expect(look.version).toBe(version + 1);
  });
});

describe('a draw', () => {
  /** The small enemy with its Poke a draw: on the ring at 1.5s, hidden until 1.9s, landing at 2.5s. */
  const drawn = (): Duel => {
    const def = enemy();
    def.behavior.rotation[0].hiddenMs = 600;
    return new Duel({ ...rules(), enemy: def }, {}, () => 0);
  };

  it('keeps its name up, typed out, and shows no countdown while it is hidden', () => {
    const d = drawn();
    const view = new BattleViewModel(d, LETTER_MS);
    run(d, 1600);
    view.update(400, 400);
    expect(view.markers).toEqual([]);
    expect(view.announcement).toEqual({ name: 'Poke', kind: 'attack', revealed: 4 });
    run(d, 400);
    view.update(400, 400);
    expect(view.markers).toHaveLength(1);
    expect(view.announcement.name).toBeNull();
  });
});

describe('a turning cut', () => {
  it('moves its countdown when it turns', () => {
    const def = enemy();
    def.behavior.rotation[0].turn = { afterMs: 500, by: 180 };
    const d = new Duel({ ...rules(), enemy: def }, {}, () => 0);
    const view = new BattleViewModel(d, LETTER_MS);
    run(d, 1600);
    view.update(400, 400);
    const before = view.markers[0];
    run(d, 500);
    view.update(400, 400);
    const at = ringPlace(d.hits[0].angle, MARKER_BEYOND, 400, 400);
    expect(view.markers[0]).not.toBe(before);
    expect(view.markers[0]).toMatchObject({ x: at.x, y: at.y });
  });
});


