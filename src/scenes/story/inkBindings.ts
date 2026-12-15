import type { Story } from 'inkjs/engine/Story';
import { characterName } from '../../data/characters';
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
  /** The royale's functions, while a royale storylet plays. Without it they read as nothing and do nothing. */
  royale?: RoyaleInk;
  /** The duel week's functions, while a week story plays: HP, gold and the build are the run's. */
  week?: WeekInk;
};

/** What ink reads and does in a duel week (`scenes/week/Week.tsx` gives it): the run's HP, gold and build. */
export type WeekInk = {
  hp(): number;
  maxHp(): number;
  addHp(amount: number): void;
  addMaxHp(amount: number): void;
  gold(): number;
  addGold(amount: number): void;
  /** A random new technique with "", or that one. */
  addTechnique(id: string): void;
  addRelic(id: string): void;
  addPotion(id: string): void;
};

/** What ink reads and does in a royale run (`scenes/royale/Royale.tsx` gives it). */
export type RoyaleInk = {
  thread(student: string): string;
  setThread(student: string, kind: string): void;
  hp(): number;
  addHp(amount: number): void;
  addLoot(id: string): void;
  alive(student: string): boolean;
  /** Who's still standing, as words. */
  standing(): string;
  beat(): number;
  here(): string;
  /** A fight once the story ends: a student or a creature; `ambush` if the player strikes first. */
  fight(enemy: string, ambush: boolean): void;
  fightResult(): string;
  keepLit(): void;
  /** Whether the player's place is dark. */
  inDark(): boolean;
  /** In an arrival: who was caught off guard, `you` or `them`. */
  offGuard(): string;
  /** The bell being heard: its number (0 for the opening), the i-th student to fall since the last one ("" past the end), what goes dark next. */
  bellNumber(): number;
  bellFallen(i: number): string;
  /** The wing that goes dark at the next bell ("river wing"), `final` if all but the final place, "" if nothing. */
  bellNext(): string;
  /** The final place's name, once the last bell has rung ("" before). */
  finalPlace(): string;
  /** The place picked on the menu's map (its name as it reads mid-sentence, "the chapel"), and whether the way there is dark or secret. */
  wayTo(): string;
  wayDark(): boolean;
  waySecret(): boolean;
  /** Something with a student was added to the history (`add_history`), for the run's results. */
  recorded(student: string, event: string): void;
  /**
   * Once the run is over, what it came to (`royale-results`): `placement` (1 is
   * the winner), `size` (everyone, the player included), `winner` (their name,
   * "" if it's the player), `elo` (the change), `gold` (made this run),
   * `injured`, `loot` (what was found, as words, "" for nothing). 0 or "" before.
   */
  result(key: string): string | number | boolean;
  /** The i-th thing that happened with a student this run (`beaten`, `aided`…; "" past the end), and who with, by name. */
  resultEvent(i: number): string;
  resultWith(i: number): string;
  /** The gold pop-up for the gold made this run, with its sound. */
  showGold(): void;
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
    (amount: number) => (hooks.week ? hooks.week.addGold(amount) : reward(applyEffects(state, [{ kind: 'gold', amount }]))),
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
    hooks.royale?.recorded(student, event);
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

  story.BindExternalFunction('gold', () => hooks.week?.gold() ?? state.gold, true);

  story.BindExternalFunction('add_item', (item: string, amount: number) => {
    applyEffects(state, [{ kind: 'item', item, amount }]);
  }, false);

  story.BindExternalFunction('price', (item: string) => SCHOOL.items[item]?.price ?? 0, true);

  story.BindExternalFunction(
    'history',
    (student: string, event: string) => state.hasHistory(student, event),
    true,
  );

  bindRoyaleFunctions(story, state, hooks.royale, hooks.week);
  bindWeekFunctions(story, hooks.week);
};

/** The duel week's own functions (game.ink, "The duel week"). Outside a week they read as nothing and do nothing. */
const bindWeekFunctions = (story: Story, week: WeekInk | undefined): void => {
  story.BindExternalFunction('max_hp', () => week?.maxHp() ?? 0, true);
  story.BindExternalFunction('add_max_hp', (amount: number) => week?.addMaxHp(amount), false);
  story.BindExternalFunction('add_technique', (id: string) => week?.addTechnique(id), false);
  story.BindExternalFunction('add_relic', (id: string) => week?.addRelic(id), false);
  story.BindExternalFunction('add_potion', (id: string) => week?.addPotion(id), false);
};

/** The royale's functions (game.ink, "The royale"). Arena knowledge is the game's; the rest is the run's, through `royale`. */
const bindRoyaleFunctions = (story: Story, state: GameState, royale: RoyaleInk | undefined, week: WeekInk | undefined): void => {
  story.BindExternalFunction('name_of', (who: string) => characterName(who), true);
  story.BindExternalFunction('knows', (key: string) => state.knows(key), true);
  story.BindExternalFunction('learn', (key: string) => state.learn(key), false);
  story.BindExternalFunction('thread', (student: string) => royale?.thread(student) ?? '', true);
  story.BindExternalFunction('set_thread', (student: string, kind: string) => royale?.setThread(student, kind), false);
  // HP is a royale's or a duel week's, whichever is playing
  story.BindExternalFunction('hp', () => royale?.hp() ?? week?.hp() ?? 0, true);
  story.BindExternalFunction('add_hp', (amount: number) => (royale ? royale.addHp(amount) : week?.addHp(amount)), false);
  story.BindExternalFunction('add_loot', (id: string) => royale?.addLoot(id), false);
  story.BindExternalFunction('alive', (student: string) => royale?.alive(student) ?? false, true);
  story.BindExternalFunction('standing', () => royale?.standing() ?? '', true);
  story.BindExternalFunction('beat', () => royale?.beat() ?? 0, true);
  story.BindExternalFunction('here', () => royale?.here() ?? '', true);
  story.BindExternalFunction('start_fight', (enemy: string) => royale?.fight(enemy, false), false);
  story.BindExternalFunction('start_ambush', (enemy: string) => royale?.fight(enemy, true), false);
  story.BindExternalFunction('fight_result', () => royale?.fightResult() ?? '', true);
  story.BindExternalFunction('keep_lit', () => royale?.keepLit(), false);
  story.BindExternalFunction('in_dark', () => royale?.inDark() ?? false, true);
  story.BindExternalFunction('off_guard', () => royale?.offGuard() ?? '', true);
  story.BindExternalFunction('bell_number', () => royale?.bellNumber() ?? 0, true);
  story.BindExternalFunction('bell_fallen', (i: number) => royale?.bellFallen(i) ?? '', true);
  story.BindExternalFunction('bell_next', () => royale?.bellNext() ?? '', true);
  story.BindExternalFunction('final_place', () => royale?.finalPlace() ?? '', true);
  story.BindExternalFunction('royale_result', (key: string) => royale?.result(key) ?? 0, true);
  story.BindExternalFunction('result_event', (i: number) => royale?.resultEvent(i) ?? '', true);
  story.BindExternalFunction('result_with', (i: number) => royale?.resultWith(i) ?? '', true);
  story.BindExternalFunction('show_gold', () => royale?.showGold(), false);
  story.BindExternalFunction('way_to', () => royale?.wayTo() ?? '', true);
  story.BindExternalFunction('way_dark', () => royale?.wayDark() ?? false, true);
  story.BindExternalFunction('way_secret', () => royale?.waySecret() ?? false, true);
};
