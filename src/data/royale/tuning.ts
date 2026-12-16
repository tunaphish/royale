import type { Tuning } from '../../model/royale/types';

/**
 * The royale's numbers, for the Old Campus PoC. Starting points to tune by
 * playing (`docs/features/003-royale-arena.md`, "Tuning").
 */
export const TUNING: Tuning = {
  studentHp: 100,
  litShare: 0.67,
  // four bells, at beats 4, 8, 12 and 16; the run ends around 20
  arrival: 0.3,
  bellEvery: 4,
  // five students: one falls by each of the first three bells, two meet you at the final
  standing: [4, 3, 2, 2],
  dark: { beat: 3, passage: 3, beast: 0.3 },
  poolChance: 0.7,
  situations: 4,
  payoffAfter: 2,
  potion: { heal: 25 },
  winnerLoss: [10, 40],
  studentGold: [10, 25],
  flee: { elo: -5, goldShare: 0.25, hpShare: 0.1 },
  // six places: the player and five students
  placementElo: [30, 18, 8, -5, -15, -25],
  bet: 10,
  injury: { lastBlow: 20, chance: 0.25, slots: 2 },
  beatDisposition: -1,
};
