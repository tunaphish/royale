import type { WeekTuning } from '../../model/week/types';

/**
 * Every number in the duel week (`docs/features/004-duel-week.md`). Most are Slay the
 * Spire's Act 1, from memory: check them before tuning around them.
 */
export const WEEK_TUNING: WeekTuning = {
  // off for now: Lorn's intro (`week-sunday.ink`) comes back once the week has a story around it
  intro: false,
  stanceOffer: 3,
  /** The duel master's schedule: sessions laid along lanes, forking where they end (`generate.ts`). Starting points for play. */
  schedule: {
    slots: 15,
    // up to three sessions at once: every pick shuts out the others running alongside it
    lanes: 3,
    // joined midway, so what the player commits to is shorter: about 3.6 slots a pick, 4 picks a week
    length: [3, 6],
    // now and then a lane has an empty slot between sessions
    gap: 0.2,
    options: 2,
    // more events and fewer fights than StS (22 and 53), so sessions differ
    weights: { event: 37, infirmary: 12, elite: 8, training: 38 },
    shops: 3,
    // Monday morning is training, Wednesday afternoon treasure (StS's floors 1 and 9)
    fixed: { 0: 'training', 7: 'treasure' },
    safeSlots: 5,
    // Friday evening: Saturday morning is the infirmary
    noInfirmary: [14],
  },
  potionSlots: 3,
  gold: { training: [10, 20], elite: [25, 35] },
  rounds: { training: 1, elite: 2, duel: 3 },
  offer: 3,
  potionChance: { start: 0.4, step: 0.1 },
  infirmary: 0.3,
  // an event slot once every event has played: nothing happens but rest
  noEvents: 12,
  burn: { heal: 5, maxHp: 10 },
  shop: {
    techniques: 3,
    relics: 2,
    potions: 2,
    prices: { technique: [50, 80], relic: [150, 250], potion: [50, 75] },
  },
};
