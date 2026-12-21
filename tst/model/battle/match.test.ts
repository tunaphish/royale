import { describe, expect, it } from 'vitest';
import { fullLoadout, Match } from '../../../src/model/battle/match';
import { MATCH_CONTENT, OPENING_LOADOUT, PLAYER, TEST_LOADOUT } from '../../../src/data/battle';
import { ENEMIES, SHELVED_ENEMIES } from '../../../src/data/enemies';
import type { EnemyDef, Loadout } from '../../../src/model/battle/types';
import type { PlayerTechnique } from '../../../src/model/battle/duel';

/** A test enemy on the thief's base: three HP bars of 10 HP, two actives and two passives, picking from every technique. */
const thief = (change: (def: EnemyDef) => void = () => {}): EnemyDef => {
  const def: EnemyDef = { ...SHELVED_ENEMIES.thief, health: 10, rounds: 3, techniques: ['hundred-cuts', 'crescent-cleave', 'razor-edge', 'razor-wire'], behavior: { ...SHELVED_ENEMIES.thief.behavior, picks: {} } };
  change(def);
  return def;
};

const matchWith = (enemy: EnemyDef = thief(), loadout: Loadout = OPENING_LOADOUT, setup = {}, roll = 0) => new Match(MATCH_CONTENT, enemy, loadout, setup, () => roll);

/** Plays an HP bar through to a win. */
const winRound = (match: Match) => {
  match.startRound();
  match.duel!.result = 'won';
  match.endRound();
};

const BUFFED: PlayerTechnique = { name: 'Buff', stance: 1, slot: 2, effect: { kind: 'damage', multiplier: 4 / 3 } };

describe('a match', () => {
  it('opens before its first HP bar, on the loadout it was given, at full HP', () => {
    const match = matchWith();
    expect(match.phase).toBe('between');
    expect(match.round).toBe(1);
    expect(match.health).toBe(PLAYER.health);
    expect(match.actionIn(0, 0)?.name).toBe('Attack');
    expect(match.actionIn(1, 3)?.name).toBe('Buff');
    expect(match.actionIn(2, 0)).toBeNull();
  });

  it('starts with the HP it was given', () => {
    expect(matchWith(thief(), OPENING_LOADOUT, { health: 20 }).health).toBe(20);
  });

  it('makes a loadout whole: three stances of four, unknown actions taken out, duplicates kept', () => {
    expect(fullLoadout({ stances: [['attack', 'nope'], ['attack']] }, MATCH_CONTENT.actions)).toEqual({
      stances: [['attack', null, null, null], ['attack', null, null, null], [null, null, null, null]],
    });
  });

  it('plays each action in its stance and slot', () => {
    const actions = matchWith(thief(), TEST_LOADOUT).rules().actions;
    expect(actions.map((a) => [a.name, a.stance, a.slot])).toEqual([
      ['Attack', 0, 0], ['Evade', 0, 1], ['Block', 0, 2], ['Magic', 0, 3],
      ['Attack', 1, 0], ['Evade', 1, 1], ['Block', 1, 2], ['Buff', 1, 3],
    ]);
  });

  it("plays each HP bar as a duel, the enemy at full HP, the player's HP and Techniques carried, the first stance's bar at its opening, the others empty", () => {
    const match = matchWith();
    const first = match.startRound()!;
    expect(match.phase).toBe('round');
    first.health = 40;
    first.techniques = [BUFFED];
    first.enemy.health = 0;
    first.result = 'won';
    match.endRound();
    expect(match.phase).toBe('between');
    expect(match.round).toBe(2);
    const second = match.startRound()!;
    expect(second.health).toBe(40);
    expect(second.enemy.health).toBe(10);
    expect(second.techniques).toEqual([BUFFED]);
    expect(second.stances.map((s) => s.atb.value)).toEqual([PLAYER.atb.opening, 0, 0]);
  });

  it('starts the fight with the opening Techniques up (Buff), on the slot holding each', () => {
    const match = matchWith();
    expect(match.startRound()!.techniques).toMatchObject([{ name: 'Buff', stance: 1, slot: 3 }]);
    const without = matchWith(thief(), { stances: [['attack', null, null, null], [null, null, null, null], [null, null, null, null]] });
    expect(without.techniques).toMatchObject([{ name: 'Buff', stance: -1, slot: -1 }]);
  });

  it("can't start an HP bar while one is under way", () => {
    const match = matchWith();
    match.startRound();
    expect(match.startRound()).toBeNull();
  });

  describe('the enemy', () => {
    it('fields everything it owns, every HP bar, its pick too', () => {
      const match = matchWith(thief((def) => (def.behavior.picks = { pool: ['quickstep'] })));
      expect(match.rules().enemyTechniqueIds).toEqual(['hundred-cuts', 'crescent-cleave', 'razor-edge', 'razor-wire']);
      winRound(match);
      expect(match.rules().enemyTechniqueIds).toEqual(['hundred-cuts', 'crescent-cleave', 'razor-edge', 'razor-wire', 'quickstep']);
    });

    it("the knight's set progression: Sharpened and three plates (quietly) before her second HP bar, then Trinity Edge", () => {
      const match = matchWith(ENEMIES.knight);
      expect(match.enemyLoadout).toEqual(['half-plate']);
      expect(match.startRound()!.enemy.plated).toBe(2);
      match.duel!.result = 'won';
      match.endRound();
      expect(match.enemyPick).toEqual({ id: 'sharpened' });
      expect(match.enemyLoadout).toEqual(['heavy-plate', 'sharpened']);
      expect(match.startRound()!.enemy.plated).toBe(3);
      match.duel!.result = 'won';
      match.endRound();
      expect(match.enemyPick).toEqual({ id: 'trinity-edge' });
      expect(match.startRound()!.enemy.plated).toBe(3);
    });

    it('can drop a technique without adding one: nothing is told', () => {
      const match = matchWith(thief((def) => (def.behavior.picks = { pool: ['quickstep'], rounds: { 2: { drop: 'crescent-cleave' } } })));
      winRound(match);
      expect(match.enemyPick).toBeNull();
      expect(match.enemyLoadout).toEqual(['hundred-cuts', 'razor-edge', 'razor-wire']);
      winRound(match);
      expect(match.enemyPick).toEqual({ id: 'quickstep' });
    });
  });

  describe("the enemy's pick", () => {
    const pickWith = (picks: EnemyDef['behavior']['picks'], roll = 0, loadout: Loadout = TEST_LOADOUT): string | undefined => {
      const match = matchWith(thief((def) => (def.behavior.picks = picks)), loadout, {}, roll);
      winRound(match);
      return match.enemyPick?.id;
    };

    it('comes from its pool, never one it has', () => {
      expect(pickWith({ pool: ['crescent-cleave', 'swallow-return', 'quickstep'] })).toBe('swallow-return');
      expect(pickWith({ pool: ['crescent-cleave'] })).toBeUndefined();
    });

    it('favours techniques by weight', () => {
      expect(pickWith({ pool: ['swallow-return', 'quickstep'] }, 0.5)).toBe('quickstep');
      expect(pickWith({ pool: ['swallow-return', 'quickstep'], weights: { 'swallow-return': 3 } }, 0.5)).toBe('swallow-return');
    });

    it("picking by counter, favours what answers the player's actions: three times for each", () => {
      // a loadout with a charge: Bristle answers it (3 to 1), Quickstep nothing
      const charging: Loadout = { stances: [['attack', 'charge', null, null], [null, null, null, null], [null, null, null, null]] };
      expect(pickWith({ pool: ['quickstep', 'bristle'] }, 0.3, charging)).toBe('quickstep');
      expect(pickWith({ pool: ['quickstep', 'bristle'], style: 'counter' }, 0.3, charging)).toBe('bristle');
    });

    it('takes a set pick for its HP bar, unless it has it', () => {
      expect(pickWith({ pool: ['swallow-return'], rounds: { 2: { add: 'iai' } } })).toBe('iai');
      expect(pickWith({ pool: ['swallow-return'], rounds: { 3: { add: 'iai' } } })).toBe('swallow-return');
      expect(pickWith({ pool: ['swallow-return'], rounds: { 2: { add: 'crescent-cleave' } } })).toBeUndefined();
    });
  });

  it('is won when the last HP bar is', () => {
    const match = matchWith();
    winRound(match);
    winRound(match);
    winRound(match);
    expect(match.phase).toBe('over');
    expect(match.result).toBe('won');
  });

  it('is lost when an HP bar is, or fled', () => {
    const match = matchWith();
    const duel = match.startRound()!;
    duel.health = 0;
    duel.lastBlow = 12;
    duel.result = 'lost';
    match.endRound();
    expect(match.phase).toBe('over');
    expect(match.result).toBe('lost');
    expect(match.lastBlow).toBe(12);
    const fled = matchWith();
    fled.startRound()!.flee();
    fled.endRound();
    expect(fled.result).toBe('fled');
  });

  it('passes an ambush to the first HP bar only', () => {
    const match = matchWith(thief(), OPENING_LOADOUT, { ambush: 'them' });
    expect(match.startRound()!.enemy.nextActionAt).toBe(0);
    match.duel!.result = 'won';
    match.endRound();
    expect(match.startRound()!.enemy.nextActionAt).toBeGreaterThan(0);
  });
});
