import { describe, expect, it } from 'vitest';
import { Story } from 'inkjs/engine/Story';
import { INK_INCLUDES } from '../../../src/assets/manifest';
import { compileStories } from '../../../src/assets/ink';
import { GameState } from '../../../src/state/gameState';
import { newGameState } from '../../../src/data/new-game';
import { bindGameFunctions, type WeekInk } from '../../../src/scenes/story/inkBindings';

/** Compiles a story against the real game.ink, binds it to a fresh game and plays it to the end. */
const play = (source: string, state = new GameState(newGameState()), week?: WeekInk) => {
  const { test } = compileStories({ test: `INCLUDE game.ink\n${source}` }, INK_INCLUDES);
  const story = new Story(test);
  bindGameFunctions(story, state, { week });
  const text = story.ContinueMaximally().trim();
  return { state, text };
};

describe('game.ink bindings', () => {
  it('reads and changes stats, flags and gold', () => {
    const { state, text } = play(`
~ add_stat("witch_trust", 2)
~ set_flag("met_witch", true)
~ add_gold(8)
{stat("witch_trust")} {flag("met_witch")} {gold()} {name_of("thief")}
`);
    expect(state.stat('witch_trust')).toBe(2);
    expect(state.gold).toBe(8);
    expect(text).toBe('2 true 8 The Thief');
  });

  it("uses a duel week's HP, gold and build while one plays", () => {
    const run = { hp: 30, maxHp: 60, gold: 5, got: [] as string[] };
    const week: WeekInk = {
      hp: () => run.hp,
      maxHp: () => run.maxHp,
      addHp: (amount) => void (run.hp += amount),
      addMaxHp: (amount) => void (run.maxHp += amount),
      gold: () => run.gold,
      addGold: (amount) => void (run.gold += amount),
      addTechnique: (id) => void run.got.push(`technique:${id}`),
      addRelic: (id) => void run.got.push(`relic:${id}`),
      addPotion: (id) => void run.got.push(`potion:${id}`),
      pickTechnique: () => void run.got.push('pick'),
      potions: () => 0,
      losePotion: () => void run.got.push('lose'),
      can: () => true,
      change: (op) => void run.got.push(op),
      copySlot: () => void run.got.push('copy'),
      upgradeRandom: (count) => void run.got.push(`upgrade:${count}`),
      injure: (id) => void run.got.push(`injure:${id}`),
      treatAll: () => void run.got.push('treat'),
      startFight: (fight) => void run.got.push(`fight:${fight}`),
      roll: (low) => low,
    };
    const { state, text } = play(`
~ add_hp(-5)
~ add_max_hp(5)
~ add_gold(3)
~ add_technique("")
~ add_relic("lens")
~ add_potion("")
~ pick_technique()
{hp()} {max_hp()} {gold()}
`, undefined, week);
    expect(text).toBe('25 65 8');
    expect(state.gold).toBe(0);
    expect(run.got).toEqual(['technique:', 'relic:lens', 'potion:', 'pick']);
  });

  it('reads as nothing outside a week', () => {
    expect(play('{hp()} {max_hp()}').text).toBe('0 0');
  });
});
