import { describe, expect, it } from 'vitest';
import { Story } from 'inkjs/engine/Story';
import { INK_INCLUDES } from '../../../src/assets/manifest';
import { compileStories } from '../../../src/assets/ink';
import { GameState } from '../../../src/state/gameState';
import { newGameState } from '../../../src/data/new-game';
import { bindGameFunctions } from '../../../src/scenes/story/inkBindings';
import type { Change } from '../../../src/model/school';

/** Compiles a story against the real game.ink, binds it to a fresh game and plays it to the end. */
const play = (source: string, state = new GameState(newGameState()), onChanges?: (changes: Change[]) => void) => {
  const { test } = compileStories({ test: `INCLUDE game.ink\n${source}` }, INK_INCLUDES);
  const story = new Story(test);
  bindGameFunctions(story, state, onChanges);
  const text = story.ContinueMaximally().trim();
  return { state, text };
};

describe('game.ink bindings', () => {
  it('reads and changes dispositions, old names included', () => {
    const { state, text } = play(`
~ add_disposition("rena", 3)
~ add_relationship("rena", 1)
{disposition("rena")} {relationship("rena")}
`);
    expect(state.disposition('rena')).toBe(4);
    expect(text).toBe('4 4');
  });

  it('reads and adds bond', () => {
    const { state, text } = play(`
~ add_bond("rena", 2)
{bond("rena")} {bond("witch")}
`);
    expect(state.bond('rena')).toBe(2);
    expect(text).toBe('2 0');
  });

  it('gives bond, gold and stats, telling the screen about rewards', () => {
    const heard: Change[] = [];
    const { state } = play(`
~ add_bond("rena", 1)
~ add_gold(8)
~ add_stat("wit", 4)
~ add_stat("perception", 2)
Done.
`, undefined, (changes) => heard.push(...changes));
    expect(state.bond('rena')).toBe(1);
    expect(state.stat('wit')).toBe(4);
    expect(state.stat('perception')).toBe(2);
    expect(heard).toEqual([
      { kind: 'bond', student: 'rena', amount: 1 },
      { kind: 'gold', amount: 8 },
      { kind: 'stat', stat: 'wit', points: 4, rankBefore: 1, rankAfter: 2 },
    ]);
  });

  it('sets and reads moods', () => {
    const { state, text } = play(`
~ set_mood("thief", "furious", 3)
{ mood("thief", "furious"): yes | no } { mood("thief", "grateful"): yes | no }
`);
    expect(state.hasMood('thief', 'furious')).toBe(true);
    expect(text).toBe('yes no');
  });

  it('reads stars and history', () => {
    const state = new GameState(newGameState());
    state.lightStar('witch-fire');
    state.addHistory('witch', 'spared');
    const { text } = play(
      `{ has_star("witch-fire"): lit | dim } { history("witch", "spared"): spared | no } { history("witch", "humiliated"): humiliated | no }`,
      state,
    );
    expect(text).toBe('lit spared no');
  });
});
