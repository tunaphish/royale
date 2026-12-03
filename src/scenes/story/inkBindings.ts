import type { Story } from 'inkjs/engine/Story';
import { SCHOOL } from '../../data/school';
import { INTEL } from '../../data/school/intel';
import { dispositionBand } from '../../model/disposition';
import { applyEffects, meetingFor, type Change } from '../../model/school';
import { intelName } from '../../model/schoolText';
import { SOCIAL_STATS, type SocialStat } from '../../model/socialStats';
import type { GameState } from '../../state/gameState';

/** What ink tells the screen playing it, beyond the game's state. */
export type InkHooks = {
  /** Rewards ink gives (bond, gold, social stats), as they happen, so a screen can show them with the line that follows. */
  onChanges?: (changes: Change[]) => void;
  /** `rank_up(student)`: a star with them is lighting, shown with the line that follows too. */
  onRankUp?: (student: string) => void;
  /** An answer from the shared endings in game.ink: `hang_out()` or `go_here()`. */
  onAnswer?: (answer: InkAnswer) => void;
};

/** The answers ink gives School from `ask_to_hang_out` and `ask_to_go_here`. */
export type InkAnswer = 'hang_out' | 'go_here';

/**
 * Connects the functions declared in src/assets/scripts/game.ink to the game's
 * state. Read-only functions are marked lookahead-safe so ink can evaluate
 * them early; functions that change state are not, so ink only calls them
 * when the line that contains them actually plays.
 * Everything a scene does goes through these: `hooks` tell the screen.
 * Functions that only change things return nothing: ink can't take other values.
 */
export const bindGameFunctions = (story: Story, state: GameState, hooks: InkHooks = {}): void => {
  const reward = (changes: Change[]) => {
    if (changes.length > 0) hooks.onChanges?.(changes);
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

  // only shows it: the star itself lights when its scene ends
  story.BindExternalFunction('rank_up', (student: string) => {
    hooks.onRankUp?.(student);
  }, false);

  story.BindExternalFunction('add_history', (student: string, event: string) => {
    applyEffects(state, [{ kind: 'history', student, event }]);
  }, false);

  story.BindExternalFunction('band', (student: string) => dispositionBand(state.disposition(student)), true);

  // greetings ask it before offering to hang out
  story.BindExternalFunction('will_hang_out', (student: string) => !meetingFor(SCHOOL, student, state).refused, true);

  story.BindExternalFunction('hang_out', () => {
    hooks.onAnswer?.('hang_out');
  }, false);

  story.BindExternalFunction('go_here', () => {
    hooks.onAnswer?.('go_here');
  }, false);

  story.BindExternalFunction('learn_intel', (intel: string) => {
    applyEffects(state, [{ kind: 'intel', intel }]);
  }, false);

  story.BindExternalFunction('has_intel', (intel: string) => state.knowsIntel(intel), true);

  story.BindExternalFunction('intel_known', () => state.intel.map((id) => intelName(SCHOOL, INTEL, id)).join(', '), true);

  story.BindExternalFunction('lose_days', (count: number) => {
    applyEffects(state, [{ kind: 'loseSlots', count }]);
  }, false);

  story.BindExternalFunction('gold', () => state.gold, true);

  story.BindExternalFunction('add_item', (item: string, amount: number) => {
    applyEffects(state, [{ kind: 'item', item, amount }]);
  }, false);

  story.BindExternalFunction('price', (item: string) => SCHOOL.items[item]?.price ?? 0, true);

  story.BindExternalFunction(
    'history',
    (student: string, event: string) => state.hasHistory(student, event),
    true,
  );
};
