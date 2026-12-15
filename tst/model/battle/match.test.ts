import { describe, expect, it } from 'vitest';
import { Match, type MatchContent } from '../../../src/model/battle/match';
import { prepareViewOf } from '../../../src/model/battle/view';
import { MATCH_CONTENT, PLAYER } from '../../../src/data/battle';
import { ENEMIES } from '../../../src/data/enemies';
import type { EnemyDef } from '../../../src/model/battle/types';

/** The thief, three rounds of 10 HP, picking from every technique. */
const thief = (change: (def: EnemyDef) => void = () => {}): EnemyDef => {
  const def: EnemyDef = { ...ENEMIES.thief, health: 10, rounds: 3, techniques: [...ENEMIES.thief.techniques], behavior: { ...ENEMIES.thief.behavior, picks: {} } };
  change(def);
  return def;
};

/** An active on every quadrant from the start (the game opens on the basics, with two to place). */
const FULL: MatchContent = {
  ...MATCH_CONTENT,
  opening: { actives: { 'left-arm': 'shield', 'right-arm': 'charge', 'left-leg': 'evade', 'right-leg': 'triple-strike' }, passives: [] },
  openingActives: 4,
};

const matchWith = (def = thief(), content: MatchContent = FULL, setup = {}): Match => new Match(content, def, setup, () => 0);

/** Starts the round and wins it on the spot. */
const winRound = (match: Match): void => {
  const duel = match.startRound()!;
  duel.enemy.health = 0;
  duel.result = 'won';
  match.endRound();
};

describe('a match', () => {
  it('opens on the opening pick, with the default loadout and full HP', () => {
    const match = matchWith();
    expect(match.phase).toBe('prepare');
    expect(match.opening).toBe(true);
    expect(match.loadout).toEqual(FULL.opening);
    expect(match.health).toBe(PLAYER.health);
    expect(match.canStart).toBe(true);
  });

  it('starts with the HP it was given', () => {
    expect(matchWith(thief(), MATCH_CONTENT, { health: 25 }).health).toBe(25);
  });

  it('places up to two actives over the basics in the opening: onto the picked quadrant, swapping, then on to the next', () => {
    const match = matchWith(thief(), MATCH_CONTENT);
    expect(match.loadout.actives).toEqual({});
    expect(match.techniqueOn('left-arm').name).toBe('Block');
    expect(match.placing).toBe('left-arm');
    // Sweep over the left arm's Block, then the next pick goes on the right arm
    match.choose('sweep');
    expect(match.activeOn('left-arm')).toBe('sweep');
    expect(match.placing).toBe('right-arm');
    match.choose('parry');
    expect(match.activeOn('right-arm')).toBe('parry');
    // two on: no third over a basic, but one can still swap, or replace one already on
    match.select('left-leg');
    expect(match.canPlace('evade')).toBe(false);
    match.choose('evade');
    expect(match.activeOn('left-leg')).toBeUndefined();
    match.select('left-arm');
    expect(match.canPlace('evade')).toBe(true);
    match.choose('evade');
    expect(match.loadout.actives).toEqual({ 'left-arm': 'evade', 'right-arm': 'parry' });
    match.choose('parry');
    expect(match.loadout.actives).toEqual({ 'left-arm': 'parry', 'right-arm': 'evade' });
    // placing it where it is takes it off, back to the basic
    match.choose('parry');
    expect(match.activeOn('left-arm')).toBeUndefined();
    expect(match.techniqueOn('left-arm').name).toBe('Block');
    // it can always start: the basics fill what's empty
    expect(match.canStart).toBe(true);
  });

  it('plays a quadrant with no active on it as its basic', () => {
    const match = matchWith(thief(), MATCH_CONTENT);
    match.select('right-leg');
    match.choose('deathblow');
    const duel = match.startRound()!;
    expect(duel.loadout.map((t) => t.name)).toEqual(['Block', 'Punch', 'Sprint', 'Deathblow']);
  });

  it('brings a basic back when its quadrant is shattered', () => {
    const match = matchWith();
    winRound(match);
    match.shatter('right-arm');
    expect(match.techniqueOn('right-arm').name).toBe('Punch');
    expect(match.startRound()!.technique('right-arm')!.name).toBe('Punch');
  });

  it('plays each active on the quadrant it was put on', () => {
    const match = matchWith();
    match.select('right-leg');
    match.choose('deathblow');
    const duel = match.startRound()!;
    expect(duel.technique('right-leg')!.name).toBe('Deathblow');
    expect(duel.technique('left-arm')!.name).toBe('Shield');
  });

  it('plays each round as a duel from the loadouts, the enemy at full HP, the player\'s HP carried', () => {
    const match = matchWith();
    const duel = match.startRound()!;
    expect(match.phase).toBe('round');
    expect(duel.loadout.map((t) => t.name)).toEqual(['Shield', 'Charge', 'Evade', 'Triple Strike']);
    expect(duel.rules.passives).toEqual([]);
    expect(duel.enemy.loadout.map((t) => t.name)).toEqual(['Thousand Cuts', 'Crescent Cleave', 'Iron Ward', 'Bramble Skin']);
    expect(duel.enemy.health).toBe(10);
    duel.health = 31;
    duel.enemy.health = 0;
    duel.result = 'won';
    match.endRound();
    expect(match.health).toBe(31);
    expect(match.startRound()!.health).toBe(31);
  });

  it('prepares between rounds: the enemy picks a technique, and the player can take any they don\'t have', () => {
    const match = matchWith();
    winRound(match);
    expect(match.phase).toBe('prepare');
    expect(match.round).toBe(2);
    expect(match.opening).toBe(false);
    expect(match.enemyPick).not.toBeNull();
    expect(match.enemyLoadout).toContain(match.enemyPick!.id);
    for (const id of Object.keys(MATCH_CONTENT.techniques)) expect(match.canTake(id)).toBe(!match.has(id));
    for (const id of Object.keys(MATCH_CONTENT.passives)) expect(match.canTake(id)).toBe(true);
  });

  describe("the enemy's pick", () => {
    const pickWith = (picks: EnemyDef['behavior']['picks'], roll = 0, content: MatchContent = FULL): string | undefined => {
      const match = new Match(content, thief((def) => (def.behavior.picks = picks)), {}, () => roll);
      winRound(match);
      return match.enemyPick?.id;
    };

    it('comes from its pool, never one it has', () => {
      expect(pickWith({ pool: ['crescent-cleave', 'frenzy', 'quickstep'] })).toBe('frenzy');
      expect(pickWith({ pool: ['crescent-cleave'] })).toBeUndefined();
    });

    it('favours techniques by weight', () => {
      // a roll of 0.5: frenzy and quickstep even, quickstep; weighed 3 to 1, frenzy
      expect(pickWith({ pool: ['frenzy', 'quickstep'] }, 0.5)).toBe('quickstep');
      expect(pickWith({ pool: ['frenzy', 'quickstep'], weights: { frenzy: 3 } }, 0.5)).toBe('frenzy');
    });

    it('picking by counter, favours what answers the player: three times for each', () => {
      // the player has a charge and a shield: Bristle answers both (9 to 1), Quickstep neither.
      // A roll of 0.2 lands on Quickstep at even odds, on Bristle at 9 to 1
      expect(pickWith({ pool: ['quickstep', 'bristle'] }, 0.2)).toBe('quickstep');
      expect(pickWith({ pool: ['quickstep', 'bristle'], style: 'counter' }, 0.2)).toBe('bristle');
    });

    it('takes a set pick for its round, unless it has it', () => {
      expect(pickWith({ pool: ['frenzy'], rounds: { 2: 'iai' } })).toBe('iai');
      expect(pickWith({ pool: ['frenzy'], rounds: { 3: 'iai' } })).toBe('frenzy');
      expect(pickWith({ pool: ['frenzy'], rounds: { 2: 'crescent-cleave' } })).toBe('frenzy');
    });
  });

  it("the enemy's active replaces the one on its limb; a passive is added", () => {
    // with random at 0 it picks the first technique it doesn't have: the Oathblade, on the right arm, the cleave's
    const match = matchWith();
    winRound(match);
    expect(match.enemyPick).toEqual({ id: 'oathblade', replaced: 'crescent-cleave' });
    expect(match.enemyLoadout).not.toContain('crescent-cleave');
    expect(match.enemyLoadout).toHaveLength(4);
  });

  it('takes one technique a round between rounds: an active onto the picked quadrant, replacing what was there', () => {
    const match = matchWith();
    winRound(match);
    match.select('right-leg');
    match.choose('sweep');
    expect(match.activeOn('right-leg')).toBe('sweep');
    expect(match.taken).toEqual({ id: 'sweep', passive: false, limb: 'right-leg', replaced: 'triple-strike' });
    match.select('left-arm');
    match.choose('parry');
    expect(match.activeOn('left-arm')).toBe('shield');
    match.choosePassive('focus');
    expect(match.hasPassive('focus')).toBe(false);
    // not one already in the loadout
    const other = matchWith();
    winRound(other);
    other.select('left-arm');
    other.choose('charge');
    expect(other.taken).toBeNull();
  });

  it('takes a passive between rounds as the round\'s technique, onto its own quadrant', () => {
    const match = matchWith();
    winRound(match);
    match.choosePassive('focus');
    expect(match.loadout.passives).toEqual(['focus']);
    expect(match.taken).toEqual({ id: 'focus', passive: true, limb: 'right-leg', replaced: null });
    expect(match.passivesOn('right-leg')).toEqual(['focus']);
    match.choose('sweep');
    expect(match.has('sweep')).toBe(false);
  });

  it('takes up to two passives in the opening, on and off', () => {
    const match = matchWith(thief(), MATCH_CONTENT);
    match.choosePassive('focus');
    match.choosePassive('iron-skin');
    expect(match.canPickPassive('quick-hands')).toBe(false);
    match.choosePassive('quick-hands');
    expect(match.loadout.passives).toEqual(['focus', 'iron-skin']);
    match.choosePassive('focus');
    expect(match.loadout.passives).toEqual(['iron-skin']);
    expect(match.taken).toBeNull();
    expect(match.startRound()!.rules.passives.map((p) => p.name)).toEqual(['Iron Skin']);
  });

  it('shatters a quadrant between rounds: its active gone, HP back up to the most, and the next pick goes there', () => {
    const match = matchWith(thief(), FULL, { health: 30 });
    expect(match.canShatter('right-arm')).toBe(false);
    winRound(match);
    expect(match.shatter('right-arm')).toBe(PLAYER.shatterHeal);
    expect(match.health).toBe(30 + PLAYER.shatterHeal);
    expect(match.activeOn('right-arm')).toBeUndefined();
    expect(match.canShatter('right-arm')).toBe(false);
    expect(match.placing).toBe('right-arm');
    // only what's missing comes back
    match.health = PLAYER.health - 5;
    expect(match.shatter('left-arm')).toBe(5);
    // it can still fight with quadrants empty
    expect(match.canStart).toBe(true);
  });

  it('prepares the next round on the first empty quadrant', () => {
    const match = matchWith();
    winRound(match);
    match.shatter('left-leg');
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
  it('shows the basics on quadrants with no active, and closes the opening pick once two are on', () => {
    const match = matchWith(thief(), MATCH_CONTENT);
    let view = prepareViewOf(match);
    expect(view.openingActives).toBe(2);
    expect(view.quadrants.map((q) => [q.name, q.basic])).toEqual([['Block', true], ['Punch', true], ['Sprint', true], ['Kick', true]]);
    match.choose('sweep');
    match.choose('parry');
    match.select('left-leg');
    view = prepareViewOf(match);
    expect(view.choices.find((c) => c.id === 'evade')!.disabled).toBe(true);
    expect(view.choices.find((c) => c.id === 'sweep')!.disabled).toBe(false);
  });

  it('lists every active for the opening, with the quadrants and where the next goes', () => {
    const view = prepareViewOf(matchWith());
    expect(view.opening).toBe(true);
    expect(view.choices).toHaveLength(Object.keys(MATCH_CONTENT.techniques).length);
    expect(view.choices.find((c) => c.id === 'evade')).toEqual({ id: 'evade', name: 'Evade', description: MATCH_CONTENT.techniques.evade.description, on: 'left leg', disabled: false });
    expect(view.choices.find((c) => c.id === 'sweep')!.on).toBeNull();
    expect(view.quadrants).toEqual([
      { limb: 'left-arm', name: 'Shield', basic: false, passives: [], placing: true },
      { limb: 'right-arm', name: 'Charge', basic: false, passives: [], placing: false },
      { limb: 'left-leg', name: 'Evade', basic: false, passives: [], placing: false },
      { limb: 'right-leg', name: 'Triple Strike', basic: false, passives: [], placing: false },
    ]);
    expect(view.placing).toBe('left arm');
    expect(view.shatter).toEqual([]);
    expect(view.enemy.map((t) => t.name)).toEqual(ENEMIES.thief.techniques.map((id) => MATCH_CONTENT.enemyTechniques[id].name));
    expect(view.enemy[0]).toEqual({ name: 'Thousand Cuts', icon: '🗡️', description: MATCH_CONTENT.enemyTechniques['thousand-cuts'].description, limb: 'left leg' });
  });

  it('between rounds: the enemy techniques, with what it took up, every technique to take, and the quadrants to shatter', () => {
    const match = matchWith();
    winRound(match);
    const view = prepareViewOf(match);
    expect(view).toMatchObject({ opening: false, taken: false, canStart: true });
    expect(view.enemy.map((t) => t.name)).toContain('Oathblade');
    expect(view.enemy.map((t) => t.name)).not.toContain('Crescent Cleave');
    expect(view.choices).toHaveLength(Object.keys(MATCH_CONTENT.techniques).length);
    expect(view.choices.find((c) => c.id === 'charge')!.disabled).toBe(true);
    expect(view.choices.find((c) => c.id === 'sweep')!.disabled).toBe(false);
    expect(view.passives.map((p) => [p.name, p.on, p.disabled])).toEqual([
      ['Iron Skin', false, false], ['Quick Hands', false, false], ['Focus', false, false], ['Second Wind', false, false],
    ]);
    expect(view.shatter.map((s) => s.limb)).toEqual(['left-arm', 'right-arm', 'left-leg', 'right-leg']);
    expect(view.shatter.find((s) => s.limb === 'right-arm')!.names).toEqual(['Charge']);
  });
});
