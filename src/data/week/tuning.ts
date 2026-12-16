import type { WeekTuning } from '../../model/week/types';

/**
 * Every number in the duel week (`docs/features/004-duel-week.md`). Most are Slay the
 * Spire's Act 1, from memory: check them before tuning around them.
 */
export const WEEK_TUNING: WeekTuning = {
  /** Generating the week: StS's map with fewer paths and a pull toward going straight, so it has camps. */
  generation: {
    floors: 15,
    // 5, not StS's 7: with 4 paths over 7, a path often ran the whole week alone (one camp, no choices)
    columns: 5,
    paths: 4,
    // 0.7 made long camps: half of weeks had one running the whole week (26% at 0.4)
    straight: 0.4,
    weights: { event: 22, infirmary: 12, elite: 8, shop: 5, training: 53 },
    // Monday morning is training, Wednesday afternoon treasure (StS's floors 1 and 9)
    fixed: { 0: 'training', 7: 'treasure' },
    safeSlots: 5,
    // Friday evening: Saturday morning is the infirmary
    noInfirmary: [14],
  },
  potionSlots: 3,
  // Wednesday morning on: StS's first three fights come from an easy pool
  hardFrom: 6,
  gold: { training: [10, 20], elite: [25, 35] },
  rounds: { training: 1, elite: 2, duel: 3 },
  offer: 3,
  potionChance: { start: 0.4, step: 0.1 },
  infirmary: 0.3,
  // an event slot once every event has played: nothing happens but rest
  noEvents: 12,
  shop: {
    techniques: 3,
    relics: 2,
    potions: 2,
    prices: { technique: [50, 80], relic: [150, 250], potion: [50, 75] },
  },
};
