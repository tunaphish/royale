import type { Tuning } from '../../model/royale/types';

/**
 * The royale's numbers, for the vertical slice. Starting points to tune by
 * playing (`docs/royale.md`, "Tuning").
 */
export const TUNING: Tuning = {
  // about one Slay the Spire act: ~30 nodes in 13 rows
  rows: 13,
  perRow: [2, 3],
  rowLinkChance: 0.3,
  extraLinkChance: 0.35,
  restSites: 5,
  nodeShares: { fauna: 0.35, cache: 0.15, event: 0.15, empty: 0.35 },
  studentHp: 100,
  zones: { firstMark: 7, every: 7, warning: 7, shrinkAt: 42, damage: 3, perSiteOut: 3 },
  rest: 0.3,
  potion: { heal: 25, price: 15 },
  investigate: { odds: 0.6, cacheOdds: 0.95, gold: [3, 8], cacheGold: [10, 20] },
  flee: { elo: -5, goldShare: 0.25, hpShare: 0.1 },
  // six places: the player and five students
  placementElo: [30, 18, 8, -5, -15, -25],
  bet: 10,
  injury: { lastBlow: 20, chance: 0.25, slots: 2 },
  sim: { wander: 0.25, hide: 0.15, winnerLoss: [10, 40], gold: [10, 25] },
  beatDisposition: -1,
};
