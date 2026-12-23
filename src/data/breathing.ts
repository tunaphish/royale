/**
 * How characters breathe, for art with a `chest` in `data/rigs.ts`.
 *
 * - `lift`: how far the chest and shoulders rise, in the art's drawn pixels.
 * - `ms`: how long one breath takes, in and out.
 */
export type BreathDef = { lift: number; ms: number };

export const BREATHS = {
  none: { lift: 0, ms: 4000 },
  /** At rest: the default. */
  calm: { lift: 1.6, ms: 4200 },
  /** A sigh, nerves, relief, tiring in a fight. */
  deep: { lift: 3.2, ms: 3400 },
  /** Out of breath. */
  heavy: { lift: 4.2, ms: 1500 },
} as const satisfies Record<string, BreathDef>;

export type BreathId = keyof typeof BREATHS;

/** Which breath a fighter takes: heavy while staggered, deep once their health is down to this share. */
export const FIGHT_BREATH = { tired: 0.5 } as const;

/** How long it takes to settle into another breath, in ms. */
export const BREATH_CHANGE_MS = 900;
