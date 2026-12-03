import { describe, expect, it } from 'vitest';
import { Story } from 'inkjs/engine/Story';
import { INK_INCLUDES } from '../../../src/assets/manifest';
import { compileStories } from '../../../src/assets/ink';
import { GameState } from '../../../src/state/gameState';
import { newGameState } from '../../../src/data/new-game';
import { bindGameFunctions, type InkAnswer } from '../../../src/scenes/story/inkBindings';
import type { Change } from '../../../src/model/school';

/** Compiles a story against the real game.ink, binds it to a fresh game and plays it to the end. */
const play = (source: string, state = new GameState(newGameState()), onChanges?: (changes: Change[]) => void) => {
  const { test } = compileStories({ test: `INCLUDE game.ink\n${source}` }, INK_INCLUDES);
  const story = new Story(test);
  bindGameFunctions(story, state, { onChanges });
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

  it('records history, intel, lost days and items, and reads them back', () => {
    const state = new GameState(newGameState());
    state.addGold(10);
    const { text } = play(`
~ add_history("thief", "humiliated")
~ learn_intel("match-rules")
~ learn_intel("deck:knight")
~ lose_days(1)
~ add_item("sweet-bun", 2)
{ has_intel("match-rules"): rules } {intel_known()} {gold()} {price("sweet-bun")}
`, state);
    expect(state.hasHistory('thief', 'humiliated')).toBe(true);
    expect(state.calendar.lostSlots).toEqual([1]);
    expect(state.items('sweet-bun')).toBe(2);
    expect(text).toBe("rules Friday's match rules, The Knight's deck 10 4");
  });

  it("says a student's band, whether they'll hang out, and passes on the answers", () => {
    const state = new GameState(newGameState());
    state.addDisposition('thief', -8);
    // the thief has no star ready, so a Hostile thief won't
    state.lightStar('thief-sizing-up');
    // rena's first star is ready, so she'd hang out even while Cold
    state.addDisposition('rena', -3);
    const answers: InkAnswer[] = [];
    const { test } = compileStories({ test: `INCLUDE game.ink
{band("thief")} {will_hang_out("thief")} {band("rena")} {will_hang_out("rena")}
~ hang_out()
~ go_here()
Done.` }, INK_INCLUDES);
    const story = new Story(test);
    // hooks may return anything (`push` returns a number): ink must not see it
    bindGameFunctions(story, state, { onAnswer: (answer) => answers.push(answer), onRankUp: () => answers });
    expect(story.ContinueMaximally().trim()).toBe('hostile false cold true\nDone.');
    expect(answers).toEqual(['hang_out', 'go_here']);
  });
});
