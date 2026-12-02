/**
 * Ring battle rules that don't need Phaser: where a strike lands, and the ATB
 * gauge (paid when an action is picked, allowed to go below zero).
 */

/** A body zone, as `data/battle.ts` defines it. */
export interface Zone {
  angle: number;
  width: number;
  critWidth: number;
}

/** Shortest distance between two ring angles, in degrees (0 to 180). */
export const angleBetween = (a: number, b: number): number => Math.abs(angleFrom(a, b));

/** How far `a` is from `b` around the ring, in degrees: positive clockwise, -180 to 180. */
export const angleFrom = (a: number, b: number): number => ((((a - b) % 360) + 540) % 360) - 180;

/**
 * The zone a strike at `angle` lands in, and whether it's a crit: inside the
 * zone's last `critWidth` degrees clockwise, the end the indicator reaches
 * last, so waiting for a crit risks missing. Null on a miss.
 */
export function strikeAt<Z extends Zone>(angle: number, zones: readonly Z[]): { zone: Z; crit: boolean } | null {
  for (const zone of zones) {
    const offset = angleFrom(angle, zone.angle);
    const half = zone.width / 2;
    if (Math.abs(offset) > half) continue;
    return { zone, crit: offset >= half - zone.critWidth };
  }
  return null;
}

/** A zone's crit band as an arc: its centre and width. */
export const critArc = (zone: Zone): { angle: number; width: number } => ({
  angle: (zone.angle + zone.width / 2 - zone.critWidth / 2 + 360) % 360,
  width: zone.critWidth,
});

/** ATB below zero: nothing can be picked, and blows hurt more. */
export const inDebt = (atb: number): boolean => atb < 0;

/** ATB after refilling for `seconds`, up to `bars`. */
export const refill = (atb: number, seconds: number, secondsPerBar: number, bars: number): number =>
  Math.min(bars, atb + seconds / secondsPerBar);

/**
 * What a blow does to the player: block takes `reduction` off, and the rest is
 * multiplied by `debtDamage` while ATB is below zero.
 */
export const damageTaken = (
  damage: number,
  { blockReduction, atb, debtDamage }: { blockReduction: number; atb: number; debtDamage: number },
): number => Math.max(0, damage - blockReduction) * (inDebt(atb) ? debtDamage : 1);

/**
 * How full each of the gauge's `bars` segments is, 0 to 1, and how much of
 * each is debt (0 to 1, from the left), for drawing it.
 */
export const gaugeSegments = (atb: number, bars: number): { fill: number; debt: number }[] =>
  Array.from({ length: bars }, (_, i) => ({
    fill: Math.min(1, Math.max(0, atb - i)),
    debt: Math.min(1, Math.max(0, -atb - i)),
  }));
