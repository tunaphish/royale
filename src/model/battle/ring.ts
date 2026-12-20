/** The ring's geometry: angles, and where a tap lands. Degrees clockwise from the top. */

/** A zone on the ring, as a limb is. */
export interface Zone {
  angle: number;
  width: number;
  critWidth: number;
}

/** An arc on the ring: its centre and width. */
export interface Arc {
  angle: number;
  width: number;
}

/** How far `a` is from `b` around the ring, in degrees: positive clockwise, -180 to 180. */
export const angleFrom = (a: number, b: number): number => ((((a - b) % 360) + 540) % 360) - 180;

/** Shortest distance between two ring angles, in degrees (0 to 180). */
export const angleBetween = (a: number, b: number): number => Math.abs(angleFrom(a, b));

/** An angle wrapped into 0 to under 360. */
export const wrapAngle = (angle: number): number => ((angle % 360) + 360) % 360;

/** Whether `angle` is inside an arc. */
export const inArc = (angle: number, arc: Arc): boolean => angleBetween(angle, arc.angle) <= arc.width / 2;

/**
 * The zone a tap at `angle` lands in, and whether it's a crit: inside the
 * `critWidth` degrees at the zone's centre. Null on a miss.
 */
export function strikeAt<Z extends Zone>(angle: number, zones: readonly Z[]): { zone: Z; crit: boolean } | null {
  for (const zone of zones) {
    const offset = Math.abs(angleFrom(angle, zone.angle));
    if (offset > zone.width / 2) continue;
    return { zone, crit: offset <= Math.min(zone.width, zone.critWidth) / 2 };
  }
  return null;
}

/** A zone's crit band as an arc: at its centre. */
export const critArc = (zone: Zone): Arc => ({ angle: wrapAngle(zone.angle), width: Math.min(zone.width, zone.critWidth) });

/** An exponential ease from 0 to 1: slow at first, then steep (a charge building). */
export const exponential = (t: number, steepness = 4): number =>
  (Math.exp(steepness * Math.min(1, Math.max(0, t))) - 1) / (Math.exp(steepness) - 1);

/**
 * How wide an arc that grows out from its centre is `clock` into growing:
 * from nothing at `from` to `width` over `growMs`, easing out (0: always whole).
 */
export const grownWidth = (width: number, from: number, growMs: number, clock: number): number => {
  if (growMs <= 0) return width;
  const t = Math.min(1, Math.max(0, (clock - from) / growMs));
  return width * (1 - (1 - t) ** 3);
};

/** How much of a countdown is left at `clock`, 1 (full, until `from`) to 0 (at `to`). */
export const countdownLeft = (from: number, to: number, clock: number): number =>
  to <= from ? 0 : Math.min(1, Math.max(0, (to - clock) / (to - from)));

/**
 * A warded cast's ward as an arc: the `share` of its arc the indicator gets to
 * first (it runs clockwise, so the arc's start), the rest open.
 */
export const wardArc = (hit: Arc, share: number): Arc => ({ angle: wrapAngle(hit.angle - hit.width / 2 + (hit.width * share) / 2), width: hit.width * share });
