import { describe, expect, it } from 'vitest';
import { incomeFor, Match, type MatchContent } from '../../../src/model/battle/match';
import { prepareViewOf } from '../../../src/model/battle/view';
import { BASICS, MATCH_CONTENT, PLAYER } from '../../../src/data/battle';
import { ENEMIES } from '../../../src/data/enemies';
import type { EnemyDef, TechniqueDef } from '../../../src/model/battle/types';

/**
 * The game's techniques and three of the tests' own, so the mana sums below don't move when the game's data does:
 * `sweep` (4 mana), `parry` and `riposte` (3 each).
 */
const TEST_TECHNIQUES: Record<string, TechniqueDef> = {
  ...MATCH_CONTENT.techniques,
  sweep: { name: 'Sweep', description: 'Clears the ring.', cost: 4, atb: 3, uses: { kind: 'once' }, tap: { kind: 'answer', all: true, refund: 'never', look: 'sweep' } },
  parry: { name: 'Parry', description: 'Cancels an attack.', cost: 3, atb: 2, uses: { kind: 'once' }, tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' } },
  riposte: { name: 'Riposte', description: 'Guards and strikes back.', cost: 3, atb: 2, atbPerSecond: 0.5, uses: { kind: 'once' }, hold: { kind: 'guard', takes: 0.5, maxMs: 2000, counter: true } },
};

/** The game's own content, with the tests' techniques. */
const CONTENT: MatchContent = { ...MATCH_CONTENT, techniques: TEST_TECHNIQUES };

/** A test enemy on the thief's base: three rounds of 10 HP, two actives and two passives, picking from every technique. */
const thief = (change: (def: EnemyDef) => void = () => {}): EnemyDef => {
  const def: EnemyDef = { ...ENEMIES.thief, health: 10, rounds: 3, techniques: ['hundred-cuts', 'crescent-cleave', 'razor-edge', 'bramble-skin'], behavior: { ...ENEMIES.thief.behavior, picks: {} } };
  change(def);
  return def;
};

/** Mana for anything, and four slots filled: for tests that aren't about mana. */
const RICH: MatchContent = { ...CONTENT, player: { ...PLAYER, income: [99] }, opening: { actives: ['attack', 'sprint', 'charge', 'parry'], passives: [] } };

/** Basics and an active from the start (the game opens on the basics alone), with mana for anything. */
const FULL: MatchContent = {
  ...RICH,
  opening: { actives: ['attack', 'charge', 'sprint', 'triple-strike'], passives: [] },
};

/** The game's own mana, from the basics: the player's income as it is. */
const PLAIN: MatchContent = CONTENT;

const matchWith = (def = thief(), content: MatchContent = FULL, setup = {}): Match => new Match(content, def, setup, () => 0);

/** Starts the round and wins it on the spot. */
const winRound = (match: Match): void => {
  const duel = match.startRound()!;
  duel.enemy.health = 0;
  duel.result = 'won';
  match.endRound();
};

/** The cost of some player techniques and passives, by ID. */
const costOf = (...ids: string[]): number => ids.reduce((sum, id) => sum + (CONTENT.techniques[id] ?? CONTENT.passives[id]).cost, 0);

describe('a match', () => {
  it("opens preparing the first round, on Attack and Sunder with two slots empty, full HP and the first round's income", () => {
    const match = matchWith(thief(), PLAIN);
    expect(match.phase).toBe('prepare');
    expect(match.opening).toBe(true);
    expect(match.loadout).toEqual({ actives: ['attack', 'sunder', null, null], passives: [] });
    expect(match.health).toBe(PLAYER.health);
    expect(match.mana).toBe(PLAYER.income[0]);
    expect(match.cost).toBe(0);
    expect(match.canStart).toBe(true);
  });

  it('starts with the HP it was given', () => {
    expect(matchWith(thief(), PLAIN, { health: 25 }).health).toBe(25);
  });

  it('reads income by round, the last repeating', () => {
    expect([1, 2, 3, 4].map((round) => incomeFor([6, 7, 8], round))).toEqual([6, 7, 8, 8]);
    expect(incomeFor([5], 3)).toBe(5);
    expect(incomeFor([], 1)).toBe(0);
  });

  it('places actives in slots: into the picked slot, swapping, then on to the next empty one', () => {
    const match = matchWith(thief(), RICH);
    expect(match.placing).toBe(0);
    // Sweep over Attack; with no slot empty, the next pick goes in the same one
    match.choose('sweep');
    expect(match.activeIn(0)).toBe('sweep');
    expect(match.placing).toBe(0);
    // placing one where it is takes it out, leaving the slot empty
    match.select(3);
    match.choose('parry');
    expect(match.activeIn(3)).toBeNull();
    // then the next pick goes in the first empty one
    match.select(0);
    match.choose('riposte');
    expect(match.placing).toBe(3);
    match.choose('flurry');
    expect(match.loadout.actives).toEqual(['riposte', 'sprint', 'charge', 'flurry']);
    // one already in swaps with what's in the picked slot
    match.select(1);
    match.choose('flurry');
    expect(match.loadout.actives).toEqual(['riposte', 'flurry', 'charge', 'sprint']);
  });

  it('can move the basics between slots, free', () => {
    const match = matchWith(thief(), PLAIN);
    match.select(3);
    match.choose('attack');
    expect(match.loadout.actives).toEqual([null, 'sunder', null, 'attack']);
    expect(match.cost).toBe(0);
  });

  it('plays each active in the slot it was put in; empty slots are empty', () => {
    const match = matchWith();
    match.select(2);
    match.choose('sprint');
    const duel = match.startRound()!;
    expect(duel.loadout.map((t) => [t.slot, t.name])).toEqual([[0, 'Attack'], [1, 'Charge'], [3, 'Triple Strike']]);
    expect(duel.technique(2)).toBeUndefined();
    const bare = matchWith(thief(), PLAIN).startRound()!;
    expect(bare.loadout.map((t) => t.name)).toEqual(['Attack', 'Sunder']);
  });

  it("plays each round as a duel from what's fielded, the enemy at full HP, the player's HP carried", () => {
    const match = matchWith();
    const duel = match.startRound()!;
    expect(match.phase).toBe('round');
    expect(duel.rules.passives).toEqual([]);
    expect(duel.enemy.loadout.map((t) => t.name)).toEqual(['Hundred Cuts', 'Crescent Cleave', 'Razor Edge', 'Bramble Skin']);
    expect(duel.enemy.health).toBe(10);
    duel.health = 31;
    duel.enemy.health = 0;
    duel.result = 'won';
    match.endRound();
    expect(match.health).toBe(31);
    expect(match.startRound()!.health).toBe(31);
  });

  it("prepares between rounds on the last round's loadout, the enemy having picked a technique", () => {
    const match = matchWith();
    winRound(match);
    expect(match.phase).toBe('prepare');
    expect(match.round).toBe(2);
    expect(match.opening).toBe(false);
    expect(match.loadout.actives).toEqual(FULL.opening.actives);
    expect(match.enemyPick).not.toBeNull();
    expect(match.enemyLoadout).toContain(match.enemyPick!.id);
  });

  it('prepares the next round on the first empty slot', () => {
    const match = matchWith();
    match.select(1);
    match.choose('charge');
    match.select(3);
    winRound(match);
    expect(match.placing).toBe(1);
  });

  describe('mana', () => {
    it('fields only what it covers: a new active or passive that costs more than is left is refused', () => {
      // 6 mana: Sweep (4) fits; then Flurry (3) doesn't, nor Quick Hands (3)
      const match = matchWith(thief(), PLAIN);
      match.choose('sweep');
      expect(match.cost).toBe(costOf('sweep'));
      expect(match.left).toBe(2);
      match.select(1);
      expect(match.canPlace('flurry')).toBe(false);
      match.choose('flurry');
      expect(match.has('flurry')).toBe(false);
      expect(match.canPlace('deathblow')).toBe(true);
      expect(match.canPickPassive('quick-hands')).toBe(false);
      match.choosePassive('quick-hands');
      expect(match.hasPassive('quick-hands')).toBe(false);
    });

    it('replaces what is in the picked slot counting what it frees, and moves what is in for nothing', () => {
      const match = matchWith(thief(), PLAIN);
      match.choose('sweep');
      match.select(1);
      match.choose('deathblow');
      expect(match.left).toBe(0);
      // Flurry (3) over Deathblow (2) needs 1 more, and nothing's left
      expect(match.canPlace('flurry')).toBe(false);
      // Riposte (3) over Sweep (4) frees 1
      match.select(0);
      match.choose('riposte');
      expect(match.activeIn(0)).toBe('riposte');
      expect(match.left).toBe(1);
      // moving one already in costs nothing
      match.select(2);
      expect(match.canPlace('deathblow')).toBe(true);
      match.choose('deathblow');
      expect(match.activeIn(2)).toBe('deathblow');
      expect(match.left).toBe(1);
    });

    it('takes passives on and off; one on always comes off', () => {
      const match = matchWith(thief(), PLAIN);
      match.choosePassive('quick-hands');
      match.choosePassive('focus');
      expect(match.loadout.passives).toEqual(['quick-hands', 'focus']);
      expect(match.left).toBe(PLAYER.income[0] - costOf('quick-hands', 'focus'));
      match.choosePassive('quick-hands');
      expect(match.loadout.passives).toEqual(['focus']);
      expect(match.startRound()!.rules.passives.map((p) => p.name)).toEqual(['Focus']);
    });

    it('pays for the loadout when the round starts, and carries the rest over with the next income', () => {
      const match = matchWith(thief(), PLAIN);
      match.select(3);
      match.choose('deathblow');
      winRound(match);
      expect(match.mana).toBe(PLAYER.income[0] - costOf('deathblow') + PLAYER.income[1]);
    });

    it("can't start while the loadout costs more than the mana (a loadout carried from a richer round)", () => {
      const match = matchWith(thief(), PLAIN);
      match.select(3);
      match.choose('deathblow');
      winRound(match);
      // 11: Parry back over Deathblow, and Sweep, Riposte and Flurry over the rest: 10
      match.select(3);
      match.choose('parry');
      match.select(0);
      match.choose('sweep');
      match.select(1);
      match.choose('riposte');
      match.select(2);
      match.choose('flurry');
      expect(match.cost).toBe(10);
      winRound(match);
      // round 3: 1 left and 8 more is 9, against a 10 loadout
      expect(match.mana).toBe(9);
      expect(match.left).toBe(-1);
      expect(match.canStart).toBe(false);
      expect(match.startRound()).toBeNull();
      match.select(0);
      match.choose('sweep');
      expect(match.canStart).toBe(true);
    });
  });

  describe('the enemy', () => {
    it('has no mana: it fields everything it owns, every round, its pick too', () => {
      const match = matchWith(thief((def) => (def.behavior.picks = { pool: ['quickstep'] })));
      expect(match.rules().enemyTechniqueIds).toEqual(['hundred-cuts', 'crescent-cleave', 'razor-edge', 'bramble-skin']);
      winRound(match);
      expect(match.rules().enemyTechniqueIds).toEqual(['hundred-cuts', 'crescent-cleave', 'razor-edge', 'bramble-skin', 'quickstep']);
    });

    it("the thief's set progression: Razor Edge before round 2, then Thousand Cuts, Hundred Cuts dropped unsaid", () => {
      const match = matchWith(ENEMIES.thief);
      expect(match.enemyLoadout).toEqual(['hundred-cuts', 'momentum']);
      winRound(match);
      expect(match.enemyPick).toEqual({ id: 'razor-edge' });
      winRound(match);
      expect(match.enemyPick).toEqual({ id: 'thousand-cuts' });
      expect(match.enemyLoadout).toEqual(['momentum', 'razor-edge', 'thousand-cuts']);
    });

    it('adds what it picks, replacing nothing', () => {
      const match = matchWith(thief((def) => (def.behavior.picks = { pool: ['oathblade'] })));
      winRound(match);
      expect(match.enemyPick).toEqual({ id: 'oathblade' });
      expect(match.enemyLoadout).toHaveLength(5);
    });

    it('can drop a technique without adding one: nothing is told', () => {
      const match = matchWith(thief((def) => (def.behavior.picks = { pool: ['quickstep'], rounds: { 2: { drop: 'crescent-cleave' } } })));
      winRound(match);
      expect(match.enemyPick).toBeNull();
      expect(match.enemyLoadout).toEqual(['hundred-cuts', 'razor-edge', 'bramble-skin']);
      // the round after has no set pick: one from its pool
      winRound(match);
      expect(match.enemyPick).toEqual({ id: 'quickstep' });
    });
  });

  describe("the enemy's pick", () => {
    const pickWith = (picks: EnemyDef['behavior']['picks'], roll = 0, content: MatchContent = FULL): string | undefined => {
      const match = new Match(content, thief((def) => (def.behavior.picks = picks)), {}, () => roll);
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

    it('picking by counter, favours what answers the player: three times for each', () => {
      // the player has a charge: Bristle answers it (3 to 1), Quickstep nothing
      expect(pickWith({ pool: ['quickstep', 'bristle'] }, 0.3)).toBe('quickstep');
      expect(pickWith({ pool: ['quickstep', 'bristle'], style: 'counter' }, 0.3)).toBe('bristle');
    });

    it('takes a set pick for its round, unless it has it', () => {
      expect(pickWith({ pool: ['swallow-return'], rounds: { 2: { add: 'iai' } } })).toBe('iai');
      expect(pickWith({ pool: ['swallow-return'], rounds: { 3: { add: 'iai' } } })).toBe('swallow-return');
      expect(pickWith({ pool: ['swallow-return'], rounds: { 2: { add: 'crescent-cleave' } } })).toBeUndefined();
    });
  });

  it('heals a second wind at the start of every round after the first', () => {
    const content: MatchContent = { ...FULL, opening: { actives: FULL.opening.actives, passives: ['second-wind', 'focus'] } };
    const match = matchWith(thief(), content, { health: 20 });
    expect(match.startRound()!.health).toBe(20);
    match.duel!.result = 'won';
    match.endRound();
    expect(match.startRound()!.health).toBe(28);
  });

  it('is won when the last round is', () => {
    const match = matchWith();
    winRound(match);
    winRound(match);
    winRound(match);
    expect(match.phase).toBe('over');
    expect(match.result).toBe('won');
  });

  it('is lost when a round is', () => {
    const match = matchWith();
    const duel = match.startRound()!;
    duel.health = 0;
    duel.lastBlow = 12;
    duel.result = 'lost';
    match.endRound();
    expect(match.phase).toBe('over');
    expect(match.result).toBe('lost');
    expect(match.lastBlow).toBe(12);
  });

  it('can be fled while preparing', () => {
    const match = matchWith();
    winRound(match);
    match.flee();
    expect(match.result).toBe('fled');
  });

  it('passes an ambush to the first round only', () => {
    const match = matchWith(thief(), FULL, { ambush: 'you' });
    expect(match.startRound()!.atb.value).toBe(PLAYER.atb.bars);
    match.duel!.result = 'won';
    match.endRound();
    expect(match.startRound()!.atb.value).toBe(0);
  });
});

describe('prepareViewOf', () => {
  it('shows the slots, the mana, and what the mana no longer covers', () => {
    const match = matchWith(thief(), PLAIN);
    let view = prepareViewOf(match);
    expect(view.mana).toEqual({ mana: 6, cost: 0, left: 6 });
    expect(view.slots.map((s) => s.name)).toEqual(['Attack', 'Sunder', null, null]);
    match.choose('sweep');
    match.select(1);
    view = prepareViewOf(match);
    expect(view.mana).toEqual({ mana: 6, cost: 4, left: 2 });
    expect(view.choices.find((c) => c.id === 'flurry')!.disabled).toBe(true);
    expect(view.choices.find((c) => c.id === 'deathblow')!.disabled).toBe(false);
    expect(view.choices.find((c) => c.id === 'sweep')!.disabled).toBe(false);
    expect(view.passives.find((p) => p.id === 'quick-hands')!.disabled).toBe(true);
    expect(view.passives.find((p) => p.id === 'focus')!.disabled).toBe(false);
  });

  it('lists every active the player owns, then the basics, with both costs, the slot each is in and where the next goes', () => {
    const view = prepareViewOf(matchWith());
    expect(view.opening).toBe(true);
    expect(view.choices.map((c) => c.id)).toEqual([...Object.keys(CONTENT.techniques), ...Object.keys(BASICS)]);
    expect(view.choices.find((c) => c.id === 'triple-strike')).toEqual({
      id: 'triple-strike', name: 'Triple Strike', description: MATCH_CONTENT.techniques['triple-strike'].description, cost: costOf('triple-strike'), atb: MATCH_CONTENT.techniques['triple-strike'].atb, slot: 4, disabled: false,
    });
    expect(view.choices.find((c) => c.id === 'sweep')!.slot).toBeNull();
    expect(view.choices.find((c) => c.id === 'sprint')).toMatchObject({ slot: 3 });
    expect(view.choices.find((c) => c.id === 'attack')).toMatchObject({ cost: 0, slot: 1 });
    expect(view.passives.map((p) => p.cost)).toEqual(Object.values(MATCH_CONTENT.passives).map((p) => p.cost));
    expect(view.slots[0]).toEqual({ slot: 0, name: 'Attack', placing: true });
    expect(view.placing).toBe(1);
  });

  it('shows the passives on, as icons', () => {
    const match = matchWith();
    match.choosePassive('focus');
    expect(prepareViewOf(match).passivesOn).toEqual([MATCH_CONTENT.passives.focus.icon]);
  });

  it("shows the enemy's techniques, in the order it owns them, and not what it dropped", () => {
    const view = prepareViewOf(matchWith());
    expect(view.enemy.map((t) => t.name)).toEqual(['Hundred Cuts', 'Crescent Cleave', 'Razor Edge', 'Bramble Skin']);
    expect(view.enemy[0]).toEqual({ name: 'Hundred Cuts', icon: '🗡️', description: MATCH_CONTENT.enemyTechniques['hundred-cuts'].description });
    const dropped = matchWith(thief((def) => (def.behavior.picks = { rounds: { 2: { drop: 'crescent-cleave' } } })));
    winRound(dropped);
    expect(prepareViewOf(dropped).enemy.map((t) => t.name)).not.toContain('Crescent Cleave');
  });
});
