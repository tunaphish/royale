import { describe, expect, it } from 'vitest';
import { Duel } from '../../../src/model/battle/duel';
import { LIMBS, PLAYER } from '../../../src/data/battle';
import type { DuelRules, EnemyDef } from '../../../src/model/battle/types';
import { BADGE_BEYOND, BattleViewModel, MARKER_BEYOND, announcementOf, ringPlace, type Announcement } from '../../../src/model/battle/view';

const LETTER_MS = 30;

/**
 * A small enemy: with `random` at 0 its first attack (Poke) is announced at
 * 1s, on the ring at 1.5s and lands at 2.5s; its ward (on the left arm,
 * covering the right arm) is cast once that attack lands and comes up 500ms later (3s).
 */
const enemy = (): EnemyDef => ({
  name: 'Dummy',
  character: 'thief',
  background: 'forest',
  health: 100,
  rounds: { actions: [1, 1], gapMs: [1000, 1000], restMs: [5000, 5000] },
  openingMs: [1000, 1000],
  announceMs: 500,
  castMs: 500,
  techniqueMs: 2000,
  music: 'knight',
  attacks: [{ name: 'Poke', hits: [{ offset: 0, width: 30, windupMs: 1000, damage: 10 }] }],
  techniques: [{ name: 'Ward', icon: '🛡️', limb: 'left-arm', breakDamage: 10, effect: { kind: 'ward', limbs: ['right-arm'] } }],
});

const rules = (): DuelRules => ({ player: PLAYER, limbs: LIMBS, techniques: [], enemy: enemy() });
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

  it('shows a cast over an attack, and an attack over a stance', () => {
    const d = duel();
    run(d, 1000);
    d.enemy.stance = { index: 0, at: 0, from: 0, until: 99999 };
    expect(announcementOf(d, LETTER_MS, fresh()).kind).toBe('attack');
    d.enemy.casting = { index: 0, at: d.clock, until: d.clock + 500 };
    expect(announcementOf(d, LETTER_MS, fresh())).toMatchObject({ name: 'Ward', kind: 'technique' });
    d.enemy.casting = null;
    d.enemy.announced = null;
    expect(announcementOf(d, LETTER_MS, fresh())).toMatchObject({ name: 'Ward', kind: 'stance' });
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

  it("puts each enemy technique's badge beside its limb, and shows it online", () => {
    const d = duel();
    const view = new BattleViewModel(d, LETTER_MS);
    view.update(400, 400);
    const at = ringPlace(LIMBS['left-arm'].angle, BADGE_BEYOND, 400, 400);
    expect(view.badges[0]).toEqual({ online: false, stacks: 0, x: Math.round(at.x * 1000) / 1000, y: Math.round(at.y * 1000) / 1000 });
    run(d, 3100);
    view.update(400, 400);
    expect(view.badges[0].online).toBe(true);
  });

  it("changes the limbs' look in place, and its version only when it changes", () => {
    const d = duel();
    const view = new BattleViewModel(d, LETTER_MS);
    const { look } = view;
    const version = look.version;
    view.update(400, 400);
    expect(look.version).toBe(version);
    expect(look.warded['right-arm']).toBe(false);
    run(d, 3100);
    view.update(400, 400);
    expect(view.look).toBe(look);
    expect(look.warded['right-arm']).toBe(true);
    expect(look.version).toBe(version + 1);
  });
});
