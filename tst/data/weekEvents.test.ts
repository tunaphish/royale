import { describe, expect, it } from 'vitest';
import { Story } from 'inkjs/engine/Story';
import { INK_INCLUDES, INK_STORIES } from '../../src/assets/manifest';
import { compileStories } from '../../src/assets/ink';
import { WEEK } from '../../src/data/week';
import { newGameState } from '../../src/data/new-game';
import { GameState } from '../../src/state/gameState';
import { bindGameFunctions, type WeekInk } from '../../src/scenes/story/inkBindings';
import {
  addHp, addMaxHp, addPotion, addRelic, addRunGold, changeSlot, injure, inkRoll, losePotion, newWeekRun, placeAction, slotsFor, treatAll, upgradeRandom,
} from '../../src/model/week/run';
import type { WeekRun } from '../../src/model/week/types';

/** What the week gives ink, on a real run, picking the first slot whenever one is asked for. */
const inkOf = (run: WeekRun, fights: string[]): WeekInk => {
  let rolls = 0;
  return {
    hp: () => run.hp,
    maxHp: () => run.maxHp,
    gold: () => run.gold,
    potions: () => run.potions.length,
    addHp: (n) => void addHp(run, n),
    addMaxHp: (n) => void addMaxHp(run, n),
    addGold: (n) => void addRunGold(run, n),
    addRelic: (id) => void addRelic(run, WEEK, id),
    addPotion: (id) => void addPotion(run, WEEK, id),
    losePotion: () => void losePotion(run),
    addTechnique: () => {},
    pickTechnique: () => {},
    can: (op) => slotsFor(run, WEEK, op).length > 0,
    change: (op) => void changeSlot(run, WEEK, op, slotsFor(run, WEEK, op)[0]),
    copySlot: () => {
      const { stance, slot } = slotsFor(run, WEEK, 'copy')[0];
      placeAction(run, WEEK, run.stances[stance].slots[slot]!, slotsFor(run, WEEK, 'place')[0]);
    },
    upgradeRandom: (n) => void upgradeRandom(run, WEEK, n),
    injure: (id) => void injure(run, WEEK, id),
    treatAll: () => void treatAll(run, WEEK),
    startFight: (fight) => void fights.push(fight),
    roll: (low, high) => inkRoll(run, low, high, rolls++),
  };
};

const freshRun = (seed: number): WeekRun => {
  const run = newWeekRun(seed, WEEK);
  run.phase = 'week';
  run.pending = null;
  injure(run, WEEK, 'rib');
  run.potions = ['tonic'];
  return run;
};

const compiled = new Map<string, string>();

/** Plays an event taking these choices, then the last one there is. Returns the choices it was shown, and the run. */
const play = (key: string, path: number[], seed: number) => {
  if (!compiled.has(key)) compiled.set(key, compileStories({ [key]: INK_STORIES[key] }, INK_INCLUDES)[key] as string);
  const run = freshRun(seed);
  const before = structuredClone(run);
  const fights: string[] = [];
  const story = new Story(compiled.get(key)!);
  story.onError = (message) => { throw new Error(`${key}: ${message}`); };
  bindGameFunctions(story, new GameState(newGameState()), { week: inkOf(run, fights) });
  const shown: string[][] = [];
  for (let guard = 0; guard < 60; guard++) {
    story.ContinueMaximally();
    const choices = story.currentChoices;
    if (choices.length === 0) return { shown, run, before, fights, ended: true };
    shown.push(choices.map((c) => c.text));
    story.ChooseChoiceIndex(Math.min(path[guard] ?? choices.length - 1, choices.length - 1));
  }
  return { shown, run, before, fights, ended: false };
};

describe.each(WEEK.events.map((e) => e.story))('event "%s"', (key) => {
  it('exists, ends down every branch, and says what every choice does', () => {
    expect(INK_STORIES[key]).toBeDefined();
    for (let seed = 1; seed <= 6; seed++) {
      for (let first = 0; first < 4; first++) {
        for (let next = 0; next < 3; next++) {
          const { shown, ended } = play(key, [first, next, next, next], seed);
          expect(ended).toBe(true);
          for (const text of shown.flat()) expect(text).toMatch(/<outcome>.+<\/outcome>/);
        }
      }
    }
  });
});

describe('what events come to', () => {
  it('Last Week\'s Loser: finds each thing once at most, or a fight', () => {
    let fought = 0;
    let cleared = 0;
    for (let seed = 1; seed <= 80; seed++) {
      const { run, before, fights } = play('week-event-loser', [0, 0, 0, 0, 0], seed);
      expect(run.relics.length).toBeLessThanOrEqual(1);
      expect([0, 30]).toContain(run.gold - before.gold);
      if (fights.length > 0) fought++;
      else {
        cleared++;
        expect(run.relics).toHaveLength(1);
        expect(run.gold - before.gold).toBe(30);
      }
    }
    expect(fought).toBeGreaterThan(cleared);
    expect(cleared).toBeGreaterThan(0);
  });

  it('The Thing in the Drain: costs more each time, until it gives', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { run, before, shown } = play('week-event-drain', Array(40).fill(0), seed);
      const tries = shown.length;
      expect(run.relics).toHaveLength(1);
      // a relic can raise max HP, and HP with it
      expect(before.hp - run.hp + (run.maxHp - before.maxHp)).toBe(Math.min(before.hp - 1, (tries * (tries + 5)) / 2));
    }
  });

  it('Three Parcels: heals a third, raises max HP by 10, or gives a relic and an injury', () => {
    expect(play('week-event-parcels', [0], 1).run.hp).toBe(100);
    expect(play('week-event-parcels', [1], 1).run).toMatchObject({ hp: 90, maxHp: 110 });
    const { run } = play('week-event-parcels', [2], 1);
    expect(run.relics).toHaveLength(1);
    expect(slotsFor(run, WEEK, 'treat')).toHaveLength(2);
  });
});
