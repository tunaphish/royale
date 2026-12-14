import { describe, expect, it } from 'vitest';
import { Match, type MatchContent } from '../../../src/model/battle/match';
import { prepareViewOf } from '../../../src/model/battle/view';
import { ENEMIES, MATCH_CONTENT, PLAYER } from '../../../src/data/battle';
import type { EnemyDef } from '../../../src/model/battle/types';

/** The thief, three rounds of 10 HP. */
const thief = (change: (def: EnemyDef) => void = () => {}): EnemyDef => {
  const def: EnemyDef = { ...ENEMIES.thief, health: 10, rounds: 3, techniques: [...ENEMIES.thief.techniques] };
  change(def);
  return def;
};

const matchWith = (def = thief(), content: MatchContent = MATCH_CONTENT, setup = {}): Match => new Match(content, def, setup, () => 0);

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
    expect(match.loadout).toEqual(MATCH_CONTENT.opening);
    expect(match.health).toBe(PLAYER.health);
    expect(match.canStart).toBe(true);
  });

  it('starts with the HP it was given', () => {
    expect(matchWith(thief(), MATCH_CONTENT, { health: 25 }).health).toBe(25);
  });

  it('places the opening: an active onto the picked quadrant, swapping with where it was, then on to the next empty one', () => {
    const match = matchWith();
    expect(match.placing).toBe('left-arm');
    // Sweep onto the left arm: the shield comes off
    match.choose('sweep');
    expect(match.loadout.actives['left-arm']).toBe('sweep');
    // Evade (on the left leg) onto the left arm: the two swap
    match.select('left-arm');
    match.choose('evade');
    expect(match.loadout.actives).toMatchObject({ 'left-arm': 'evade', 'left-leg': 'sweep' });
    // placing it where it is takes it off: the quadrant is empty, and the opening can't start
    match.choose('evade');
    expect(match.activeOn('left-arm')).toBeUndefined();
    expect(match.canStart).toBe(false);
    // Charge (on the right arm) onto the empty left arm: it moves, and the next pick goes on the right arm
    match.choose('charge');
    expect(match.activeOn('left-arm')).toBe('charge');
    expect(match.activeOn('right-arm')).toBeUndefined();
    expect(match.placing).toBe('right-arm');
    match.choose('parry');
    expect(match.canStart).toBe(true);
    // all four full: placing stays where it was
    expect(match.placing).toBe('right-arm');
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

  it('prepares between rounds: the enemy picks a technique, and the player is offered actives they don\'t have', () => {
    const match = matchWith();
    winRound(match);
    expect(match.phase).toBe('prepare');
    expect(match.round).toBe(2);
    expect(match.opening).toBe(false);
    expect(match.enemyPick).not.toBeNull();
    expect(match.enemyLoadout).toContain(match.enemyPick!.id);
    expect(match.offers).toHaveLength(MATCH_CONTENT.offers);
    for (const offer of match.offers) {
      expect(match.has(offer)).toBe(false);
      expect(MATCH_CONTENT.techniques[offer]).toBeDefined();
    }
  });

  it("the enemy's active replaces the one on its limb; a passive is added", () => {
    // with random at 0 it picks the first technique it doesn't have: the Oathblade, on the right arm, the cleave's
    const match = matchWith();
    winRound(match);
    expect(match.enemyPick).toEqual({ id: 'oathblade', replaced: 'crescent-cleave' });
    expect(match.enemyLoadout).not.toContain('crescent-cleave');
    expect(match.enemyLoadout).toHaveLength(4);
  });

  it('takes one offer at most, onto the picked quadrant, replacing what was there', () => {
    const match = matchWith();
    winRound(match);
    match.offers = ['sweep', 'parry'];
    match.select('right-leg');
    match.choose('sweep');
    expect(match.activeOn('right-leg')).toBe('sweep');
    expect(match.taken).toEqual({ id: 'sweep', limb: 'right-leg', replaced: 'triple-strike' });
    match.select('left-arm');
    match.choose('parry');
    expect(match.activeOn('left-arm')).toBe('shield');
    // only what's offered
    const other = matchWith();
    winRound(other);
    other.offers = [];
    other.choose('parry');
    expect(other.taken).toBeNull();
  });

  it('shatters a quadrant between rounds: its active gone, HP back up to the most, and the next pick goes there', () => {
    const match = matchWith(thief(), MATCH_CONTENT, { health: 30 });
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
    const content: MatchContent = { ...MATCH_CONTENT, opening: { actives: MATCH_CONTENT.opening.actives, passives: ['second-wind', 'focus'] } };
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
    const match = matchWith(thief(), MATCH_CONTENT, { ambush: 'you' });
    expect(match.startRound()!.enemy.techniques[0].readyAt).toBeGreaterThan(0);
    match.duel!.result = 'won';
    match.endRound();
    expect(match.startRound()!.enemy.techniques[0].readyAt).toBe(0);
  });
});

describe('prepareViewOf', () => {
  it('lists every active for the opening, with the quadrants and where the next goes', () => {
    const view = prepareViewOf(matchWith());
    expect(view.opening).toBe(true);
    expect(view.choices).toHaveLength(Object.keys(MATCH_CONTENT.techniques).length);
    expect(view.choices.find((c) => c.id === 'evade')).toEqual({ id: 'evade', name: 'Evade', cooldownMs: MATCH_CONTENT.techniques.evade.cooldownMs, on: 'left leg' });
    expect(view.choices.find((c) => c.id === 'sweep')!.on).toBeNull();
    expect(view.quadrants).toEqual([
      { limb: 'left-arm', name: 'Shield', placing: true },
      { limb: 'right-arm', name: 'Charge', placing: false },
      { limb: 'left-leg', name: 'Evade', placing: false },
      { limb: 'right-leg', name: 'Triple Strike', placing: false },
    ]);
    expect(view.placing).toBe('left arm');
    expect(view.shatter).toEqual([]);
    expect(view.enemyPick).toBeNull();
  });

  it('between rounds: what the enemy took up, the offers, and the quadrants to shatter', () => {
    const match = matchWith();
    winRound(match);
    const view = prepareViewOf(match);
    expect(view).toMatchObject({ opening: false, round: 2, rounds: 3, taken: false, canStart: true });
    expect(view.enemyPick).toEqual({ name: 'Oathblade', icon: '⚔️', active: true, limb: 'right arm', replaced: 'Crescent Cleave' });
    expect(view.choices).toHaveLength(MATCH_CONTENT.offers);
    expect(view.shatter.map((s) => s.limb)).toEqual(['left-arm', 'right-arm', 'left-leg', 'right-leg']);
    expect(view.shatter.find((s) => s.limb === 'right-arm')!.names).toEqual(['Charge']);
  });
});
