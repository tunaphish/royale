/** The player's stamina, the ATB gauge: refilling, and how it's drawn. */

/**
 * How full each of the gauge's `bars` segments is, 0 to 1, filling one after
 * another, and how much of each is debt (0 to 1, from the left), for drawing it.
 */
export const gaugeSegments = (stamina: number, bars: number): { fill: number; debt: number }[] =>
  Array.from({ length: bars }, (_, i) => ({
    fill: Math.min(1, Math.max(0, stamina - i)),
    debt: Math.min(1, Math.max(0, -stamina - i)),
  }));

/** Stamina after refilling for `seconds`, up to `max`. */
export const refillStamina = (stamina: number, seconds: number, perSecond: number, max: number): number =>
  Math.min(max, stamina + perSecond * seconds);
