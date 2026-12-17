import { describe, expect, it } from 'vitest';
import { incomeFor, Match, type MatchContent } from '../../../src/model/battle/match';
import { prepareViewOf } from '../../../src/model/battle/view';
import { MATCH_CONTENT, PLAYER } from '../../../src/data/battle';
import { ENEMIES } from '../../../src/data/enemies';
import type { EnemyDef } from '../../../src/model/battle/types';

/** A test enemy on the thief's base: three rounds of 10 HP, two actives and two passives, picking from every technique. */
const thief = (change: (def: EnemyDef) => void = () => {}): EnemyDef => {
  const def: EnemyDef = { ...ENEMIES.thief, health: 10, rounds: 3, techniques: ['hundred-cuts', 'crescent-cleave', 'iron-ward', 'bramble-skin'], behavior: { ...ENEMIES.thief.behavior, picks: {} } };
  change(def);
  return def;
};

/** Mana for anything: for tests that aren't about mana. */
const RICH: MatchContent = { ...MATCH_CONTENT, player: { ...PLAYER, income: [99] } };

/** An active on every quadrant from the start (the game opens on the basics), with mana for anything. */
const FULL: MatchContent = {
  ...RICH,
  opening: { actives: { 'left-arm': 'shield', 'right-arm': 'charge', 'left-leg': 'evade', 'right-leg': 'triple-strike' }, passives: [] },
};

/** The game's own mana, from the basics: the player's income as it is. */
const PLAIN: MatchContent = MATCH_CONTENT;

const matchWith = (def = thief(), content: MatchContent = FULL, setup = {}): Match => new Match(content, def, setup, () => 0);

/** Starts the round and wins it on the spot. */
const winRound = (match: Match): void => {
  const duel = match.startRound()!;
  duel.enemy.health = 0;
  duel.result = 'won';
  match.endRound();
};

/** The cost of some player techniques and passives, by ID. */
const costOf = (...ids: string[]): number => ids.reduce((sum, id) => sum + (MATCH_CONTENT.techniques[id] ?? MATCH_CONTENT.passives[id]).cost, 0);

describe('a match', () => {
  it('opens preparing the first round, with the opening loadout, full HP and the first round\'s income', () => {
    const match = matchWith(thief(), PLAIN);
    expect(match.phase).toBe('prepare');
    expect(match.opening).toBe(true);
    expect(match.loadout).toEqual(PLAIN.opening);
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

  it('places actives over the basics: onto the picked quadrant, swapping, then on to the next empty one', () => {
    const match = matchWith(thief(), RICH);
    expect(match.loadout.actives).toEqual({});
    expect(match.techniqueOn('left-arm').name).toBe('Block');
    expect(match.placing).toBe('left-arm');
    // Sweep over the left arm's Block, then the next pick goes on the right arm
    match.choose('sweep');
    expect(match.activeOn('left-arm')).toBe('sweep');
    expect(match.placing).toBe('right-arm');
    match.choose('parry');
    match.choose('evade');
    match.choose('charge');
    // no limit but the mana: all four on
    expect(match.loadout.actives).toEqual({ 'left-arm': 'sweep', 'right-arm': 'parry', 'left-leg': 'evade', 'right-leg': 'charge' });
    // one already on swaps with what's on the picked quadrant
    match.select('left-arm');
    match.choose('parry');
    expect(match.loadout.actives).toMatchObject({ 'left-arm': 'parry', 'right-arm': 'sweep' });
    // placing it where it is takes it off, back to the basic
    match.choose('parry');
    expect(match.activeOn('left-arm')).toBeUndefined();
    expect(match.techniqueOn('left-arm').name).toBe('Block');
  });

  it('plays a quadrant with no active on it as its basic', () => {
    const match = matchWith(thief(), RICH);
    match.select('right-leg');
    match.choose('deathblow');
    const duel = match.startRound()!;
    expect(duel.loadout.map((t) => t.name)).toEqual(['Block', 'Punch', 'Sprint', 'Deathblow']);
  });

  it('plays each active on the quadrant it was put on', () => {
    const match = matchWith();
    match.select('right-leg');
    match.choose('deathblow');
    const duel = match.startRound()!;
    expect(duel.technique('right-leg')!.name).toBe('Deathblow');
    expect(duel.technique('left-arm')!.name).toBe('Shield');
  });

  it("plays each round as a duel from what's fielded, the enemy at full HP, the player's HP carried", () => {
    const match = matchWith();
    const duel = match.startRound()!;
    expect(match.phase).toBe('round');
    expect(duel.loadout.map((t) => t.name)).toEqual(['Shield', 'Charge', 'Evade', 'Triple Strike']);
    expect(duel.rules.passives).toEqual([]);
    expect(duel.enemy.loadout.map((t) => t.name)).toEqual(['Hundred Cuts', 'Crescent Cleave', 'Iron Ward', 'Bramble Skin']);
    expect(duel.enemy.health).toBe(10);
    duel.health = 31;
    duel.enemy.health = 0;
    duel.result = 'won';
    match.endRound();
    expect(match.health).toBe(31);
    expect(match.startRound()!.health).toBe(31);
  });

  it('prepares between rounds on the last round\'s loadout, the enemy having picked a technique', () => {
    const match = matchWith();
    winRound(match);
    expect(match.phase).toBe('prepare');
    expect(match.round).toBe(2);
    expect(match.opening).toBe(false);
    expect(match.loadout.actives).toEqual(FULL.opening.actives);
    expect(match.enemyPick).not.toBeNull();
    expect(match.enemyLoadout).toContain(match.enemyPick!.id);
  });

  describe('mana', () => {
    it('fields only what it covers: a new active or passive that costs more than is left is refused', () => {
      // 6 mana: Charge (3) and Parry (3) fit; Evade (2) doesn't, nor Iron Skin (2)
      const match = matchWith(thief(), PLAIN);
      match.choose('charge');
      match.choose('parry');
      expect(match.cost).toBe(costOf('charge', 'parry'));
      expect(match.left).toBe(0);
      expect(match.canPlace('evade')).toBe(false);
      match.choose('evade');
      expect(match.has('evade')).toBe(false);
      expect(match.canPickPassive('iron-skin')).toBe(false);
      match.choosePassive('iron-skin');
      expect(match.hasPassive('iron-skin')).toBe(false);
    });

    it('replaces what is on the picked quadrant counting what it frees, and moves what is on for nothing', () => {
      const match = matchWith(thief(), PLAIN);
      match.choose('charge');
      match.choose('parry');
      // Sweep (4) over Charge (3) needs 1 more, and nothing's left
      match.select('left-arm');
      expect(match.canPlace('sweep')).toBe(false);
      // Evade (2) over Charge (3) frees 1
      match.choose('evade');
      expect(match.activeOn('left-arm')).toBe('evade');
      expect(match.left).toBe(1);
      // moving one already on costs nothing
      match.select('right-leg');
      expect(match.canPlace('parry')).toBe(true);
      match.choose('parry');
      expect(match.activeOn('right-leg')).toBe('parry');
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
      match.choose('evade');
      winRound(match);
      expect(match.mana).toBe(PLAYER.income[0] - costOf('evade') + PLAYER.income[1]);
    });

    it('banks: a light round now fields more later', () => {
      // round 1 on Evade alone (2 of 6): 4 carried, 7 more, so 11 for round 2
      const light = matchWith(thief(), PLAIN);
      light.choose('evade');
      winRound(light);
      expect(light.mana).toBe(11);
      // a full round 1 (6 of 6): 7 for round 2
      const full = matchWith(thief(), PLAIN);
      full.choose('charge');
      full.choose('parry');
      winRound(full);
      expect(full.mana).toBe(7);
    });

    it("can't start while the loadout costs more than the mana (a loadout carried from a richer round)", () => {
      const match = matchWith(thief(), PLAIN);
      match.choose('evade');
      winRound(match);
      // 11: Sweep, Charge, Parry (10) and Evade still on (2) is 12
      match.select('left-arm');
      match.choose('sweep');
      match.choose('charge');
      match.choose('parry');
      expect(match.cost).toBe(10);
      winRound(match);
      // round 3: 1 left and 8 more is 9, against a 10 loadout
      expect(match.mana).toBe(9);
      expect(match.left).toBe(-1);
      expect(match.canStart).toBe(false);
      expect(match.startRound()).toBeNull();
      // taking one off lets it start
      match.select('left-arm');
      match.choose('sweep');
      expect(match.canStart).toBe(true);
    });
  });

  describe('the enemy', () => {
    it('has no mana: it fields everything it owns, every round, its pick too', () => {
      const match = matchWith(thief((def) => (def.behavior.picks = { pool: ['quickstep'] })));
      expect(match.rules().enemyTechniqueIds).toEqual(['hundred-cuts', 'crescent-cleave', 'iron-ward', 'bramble-skin']);
      winRound(match);
      expect(match.rules().enemyTechniqueIds).toEqual(['hundred-cuts', 'crescent-cleave', 'iron-ward', 'bramble-skin', 'quickstep']);
    });

    it("the thief's set progression: Razor Edge before round 2, then Thousand Cuts in Hundred Cuts' place", () => {
      const match = matchWith(ENEMIES.thief);
      expect(match.enemyLoadout).toEqual(['hundred-cuts', 'momentum']);
      winRound(match);
      expect(match.enemyPick).toEqual({ id: 'razor-edge', replaced: null });
      winRound(match);
      expect(match.enemyPick).toEqual({ id: 'thousand-cuts', replaced: 'hundred-cuts' });
      expect(match.enemyLoadout).toEqual(['momentum', 'razor-edge', 'thousand-cuts']);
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
      // a roll of 0.5: Swallow Return and Quickstep even, Quickstep; weighed 3 to 1, Swallow Return
      expect(pickWith({ pool: ['swallow-return', 'quickstep'] }, 0.5)).toBe('quickstep');
      expect(pickWith({ pool: ['swallow-return', 'quickstep'], weights: { 'swallow-return': 3 } }, 0.5)).toBe('swallow-return');
    });

    it('picking by counter, favours what answers the player: three times for each', () => {
      // the player has a charge and a shield: Bristle answers both (9 to 1), Quickstep neither.
      // A roll of 0.2 lands on Quickstep at even odds, on Bristle at 9 to 1
      expect(pickWith({ pool: ['quickstep', 'bristle'] }, 0.2)).toBe('quickstep');
      expect(pickWith({ pool: ['quickstep', 'bristle'], style: 'counter' }, 0.2)).toBe('bristle');
    });

    it('takes a set pick for its round, unless it has it', () => {
      expect(pickWith({ pool: ['swallow-return'], rounds: { 2: 'iai' } })).toBe('iai');
      expect(pickWith({ pool: ['swallow-return'], rounds: { 3: 'iai' } })).toBe('swallow-return');
      expect(pickWith({ pool: ['swallow-return'], rounds: { 2: 'crescent-cleave' } })).toBe('swallow-return');
    });
  });

  it("the enemy's active replaces the one on its limb; a passive is added", () => {
    // Oathblade is on the right arm, the cleave's; Quickstep is a passive
    const active = matchWith(thief((def) => (def.behavior.picks = { pool: ['oathblade'] })));
    winRound(active);
    expect(active.enemyPick).toEqual({ id: 'oathblade', replaced: 'crescent-cleave' });
    expect(active.enemyLoadout).not.toContain('crescent-cleave');
    expect(active.enemyLoadout).toHaveLength(4);
    const passive = matchWith(thief((def) => (def.behavior.picks = { pool: ['quickstep'] })));
    winRound(passive);
    expect(passive.enemyPick).toEqual({ id: 'quickstep', replaced: null });
    expect(passive.enemyLoadout).toHaveLength(5);
  });

  it('prepares the next round on the first empty quadrant', () => {
    const match = matchWith();
    match.select('left-leg');
    match.choose('evade');
    match.select('left-arm');
    winRound(match);
    expect(match.placing).toBe('left-leg');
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
    expect(match.startRound()!.enemy.techniques[0].readyAt).toBeGreaterThan(0);
    match.duel!.result = 'won';
    match.endRound();
    expect(match.startRound()!.enemy.techniques[0].readyAt).toBe(0);
  });
});

describe('prepareViewOf', () => {
  it('shows the basics on quadrants with no active, the mana, and what the mana no longer covers', () => {
    const match = matchWith(thief(), PLAIN);
    let view = prepareViewOf(match);
    expect(view.mana).toEqual({ mana: 6, cost: 0, left: 6 });
    expect(view.quadrants.map((q) => [q.name, q.basic])).toEqual([['Block', true], ['Punch', true], ['Sprint', true], ['Kick', true]]);
    match.choose('sweep');
    view = prepareViewOf(match);
    expect(view.mana).toEqual({ mana: 6, cost: 4, left: 2 });
    expect(view.choices.find((c) => c.id === 'charge')!.disabled).toBe(true);
    expect(view.choices.find((c) => c.id === 'evade')!.disabled).toBe(false);
    expect(view.choices.find((c) => c.id === 'sweep')!.disabled).toBe(false);
    expect(view.passives.find((p) => p.id === 'quick-hands')!.disabled).toBe(true);
    expect(view.passives.find((p) => p.id === 'focus')!.disabled).toBe(false);
  });

  it('lists every active and passive the player owns, with costs, the quadrants and where the next goes', () => {
    const view = prepareViewOf(matchWith());
    expect(view.opening).toBe(true);
    expect(view.choices).toHaveLength(Object.keys(MATCH_CONTENT.techniques).length);
    expect(view.choices.find((c) => c.id === 'evade')).toEqual({
      id: 'evade', name: 'Evade', description: MATCH_CONTENT.techniques.evade.description, cost: costOf('evade'), on: 'left leg', disabled: false,
    });
    expect(view.choices.find((c) => c.id === 'sweep')!.on).toBeNull();
    expect(view.passives.map((p) => p.cost)).toEqual(Object.values(MATCH_CONTENT.passives).map((p) => p.cost));
    // each on its own quadrant, where the picker shows it
    expect(view.passives.map((p) => p.quadrant)).toEqual(Object.values(MATCH_CONTENT.passives).map((p) => p.limb));
    expect(view.quadrants).toEqual([
      { limb: 'left-arm', name: 'Shield', basic: false, passives: [], placing: true },
      { limb: 'right-arm', name: 'Charge', basic: false, passives: [], placing: false },
      { limb: 'left-leg', name: 'Evade', basic: false, passives: [], placing: false },
      { limb: 'right-leg', name: 'Triple Strike', basic: false, passives: [], placing: false },
    ]);
    expect(view.placing).toBe('left arm');
  });

  it("shows the enemy's techniques, in the order it owns them", () => {
    const view = prepareViewOf(matchWith());
    expect(view.enemy.map((t) => t.name)).toEqual(['Hundred Cuts', 'Crescent Cleave', 'Iron Ward', 'Bramble Skin']);
    expect(view.enemy[0]).toEqual({
      name: 'Hundred Cuts', icon: '🗡️', description: MATCH_CONTENT.enemyTechniques['hundred-cuts'].description, limb: 'left leg', limbId: 'left-leg',
    });
  });

  it('between rounds: what the enemy took up, and every technique to field', () => {
    const match = matchWith(thief((def) => (def.behavior.picks = { pool: ['oathblade'] })));
    winRound(match);
    const view = prepareViewOf(match);
    expect(view).toMatchObject({ opening: false, canStart: true });
    expect(view.enemy.map((t) => t.name)).toContain('Oathblade');
    expect(view.enemy.map((t) => t.name)).not.toContain('Crescent Cleave');
    expect(view.choices).toHaveLength(Object.keys(MATCH_CONTENT.techniques).length);
  });
});
