import type { Story } from 'inkjs/engine/Story';
import { applyEffects, type Change } from '../../model/school';
import { SOCIAL_STATS, type SocialStat } from '../../model/socialStats';
import type { GameState } from '../../state/gameState';

/**
 * Connects the functions declared in src/assets/scripts/game.ink to the game's
 * state. Read-only functions are marked lookahead-safe so ink can evaluate
 * them early; functions that change state are not, so ink only calls them
 * when the line that contains them actually plays.
 *
 * `onChanges` hears about rewards ink gives (bond, gold, social stats) as
 * they happen, so a screen can show them with the line that follows.
 */
export const bindGameFunctions = (story: Story, state: GameState, onChanges?: (changes: Change[]) => void): void => {
  const reward = (changes: Change[]) => {
    if (changes.length > 0) onChanges?.(changes);
  };

  story.BindExternalFunction('stat', (name: string) => state.stat(name), true);

  story.BindExternalFunction('flag', (name: string) => state.flag(name), true);

  story.BindExternalFunction(
    'set_flag',
    (name: string, value: boolean) => state.setFlag(name, value),
    false,
  );

  story.BindExternalFunction(
    'disposition',
    (student: string) => state.disposition(student),
    true,
  );

  story.BindExternalFunction(
    'add_disposition',
    (student: string, amount: number) => state.addDisposition(student, amount),
    false,
  );

  // The old names for disposition, kept so existing stories still work.
  story.BindExternalFunction(
    'relationship',
    (student: string) => state.disposition(student),
    true,
  );

  story.BindExternalFunction(
    'add_relationship',
    (student: string, amount: number) => state.addDisposition(student, amount),
    false,
  );

  story.BindExternalFunction(
    'mood',
    (student: string, mood: string) => state.hasMood(student, mood),
    true,
  );

  story.BindExternalFunction(
    'set_mood',
    (student: string, mood: string, slots: number) => state.setMood(student, mood, slots),
    false,
  );

  story.BindExternalFunction('bond', (student: string) => state.bond(student), true);

  story.BindExternalFunction(
    'add_bond',
    (student: string, amount: number) => reward(applyEffects(state, [{ kind: 'bond', student, amount }])),
    false,
  );

  story.BindExternalFunction(
    'add_gold',
    (amount: number) => reward(applyEffects(state, [{ kind: 'gold', amount }])),
    false,
  );

  // social stats are rewards; any other stat just changes
  story.BindExternalFunction(
    'add_stat',
    (name: string, points: number) => {
      if ((SOCIAL_STATS as readonly string[]).includes(name)) {
        reward(applyEffects(state, [{ kind: 'stat', stat: name as SocialStat, points }]));
      } else {
        state.addStat(name, points);
      }
    },
    false,
  );

  story.BindExternalFunction('has_star', (star: string) => state.hasStar(star), true);

  story.BindExternalFunction(
    'history',
    (student: string, event: string) => state.hasHistory(student, event),
    true,
  );
};
