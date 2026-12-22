import type { Story } from 'inkjs/engine/Story';
import { characterName } from '../../data/characters';
import type { GameState } from '../../state/gameState';
import type { EventFight, SlotOp } from '../../model/week/types';

/** What ink tells the screen playing it, beyond the game's state. */
export type InkHooks = {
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
  /** Technique cards to pick one from (or skip), as after a fight; the story waits for the pick. */
  pickTechnique(): void;
  potions(): number;
  losePotion(): void;
  /** Whether there's a slot this can be done to. */
  can(op: SlotOp): boolean;
  /** The player picks a slot, and this is done to it; the story waits. */
  change(op: Exclude<SlotOp, 'place' | 'copy'>): void;
  copySlot(): void;
  upgradeRandom(count: number): void;
  injure(id: string): void;
  treatAll(): void;
  /** A fight, once the story has ended. */
  startFight(fight: EventFight): void;
  /** A number from `low` to `high`, the same after a reload. */
  roll(low: number, high: number): number;
};

/**
 * Connects the functions declared in src/assets/scripts/game.ink to the game's
 * state. Read-only functions are marked lookahead-safe so ink can evaluate
 * them early; functions that change state are not, so ink only calls them
 * when the line that contains them actually plays.
 * Functions that only change things return nothing: ink can't take other values.
 */
export const bindGameFunctions = (story: Story, state: GameState, hooks: InkHooks = {}): void => {
  const { week } = hooks;

  story.BindExternalFunction('stat', (name: string) => state.stat(name), true);

  story.BindExternalFunction('add_stat', (name: string, points: number) => state.addStat(name, points), false);

  story.BindExternalFunction('flag', (name: string) => state.flag(name), true);

  story.BindExternalFunction('set_flag', (name: string, value: boolean) => state.setFlag(name, value), false);

  story.BindExternalFunction('name_of', (who: string) => characterName(who), true);

  // gold is a duel week's while one plays, the game's otherwise
  story.BindExternalFunction('gold', () => week?.gold() ?? state.gold, true);

  story.BindExternalFunction('add_gold', (amount: number) => (week ? week.addGold(amount) : state.addGold(amount)), false);

  bindWeekFunctions(story, week);
};

/** The duel week's own functions (game.ink, "The duel week"). Outside a week they read as nothing and do nothing. */
const bindWeekFunctions = (story: Story, week: WeekInk | undefined): void => {
  story.BindExternalFunction('hp', () => week?.hp() ?? 0, true);
  story.BindExternalFunction('add_hp', (amount: number) => week?.addHp(amount), false);
  story.BindExternalFunction('max_hp', () => week?.maxHp() ?? 0, true);
  story.BindExternalFunction('add_max_hp', (amount: number) => week?.addMaxHp(amount), false);
  story.BindExternalFunction('add_technique', (id: string) => week?.addTechnique(id), false);
  story.BindExternalFunction('add_relic', (id: string) => week?.addRelic(id), false);
  story.BindExternalFunction('add_potion', (id: string) => week?.addPotion(id), false);
  story.BindExternalFunction('pick_technique', () => week?.pickTechnique(), false);
  story.BindExternalFunction('potions', () => week?.potions() ?? 0, true);
  story.BindExternalFunction('lose_potion', () => week?.losePotion(), false);
  story.BindExternalFunction('can', (op: SlotOp) => week?.can(op) ?? false, true);
  story.BindExternalFunction('empty_slot', () => week?.change('empty'), false);
  story.BindExternalFunction('transform_slot', () => week?.change('transform'), false);
  story.BindExternalFunction('upgrade_slot', () => week?.change('upgrade'), false);
  story.BindExternalFunction('burn_slot', () => week?.change('burn'), false);
  story.BindExternalFunction('give_slot', () => week?.change('give'), false);
  story.BindExternalFunction('copy_slot', () => week?.copySlot(), false);
  story.BindExternalFunction('upgrade_random', (count: number) => week?.upgradeRandom(count), false);
  story.BindExternalFunction('injure', (id: string) => week?.injure(id), false);
  story.BindExternalFunction('treat_all', () => week?.treatAll(), false);
  story.BindExternalFunction('start_fight', (fight: EventFight) => week?.startFight(fight), false);
  story.BindExternalFunction('roll', (low: number, high: number) => week?.roll(low, high) ?? low, false);
};
