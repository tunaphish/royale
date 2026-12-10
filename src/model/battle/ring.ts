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
 * zone's last `critWidth` (plus `critBonus`, at most the whole zone) degrees
 * clockwise, the end the indicator reaches last. Null on a miss.
 */
export function strikeAt<Z extends Zone>(angle: number, zones: readonly Z[], critBonus = 0): { zone: Z; crit: boolean } | null {
  for (const zone of zones) {
    const offset = angleFrom(angle, zone.angle);
    const half = zone.width / 2;
    if (Math.abs(offset) > half) continue;
    return { zone, crit: offset >= half - Math.min(zone.width, zone.critWidth + critBonus) };
  }
  return null;
}

/** A zone's crit band as an arc, `critBonus` degrees wider (at most the whole zone). */
export const critArc = (zone: Zone, critBonus = 0): Arc => {
  const width = Math.min(zone.width, zone.critWidth + critBonus);
  return { angle: wrapAngle(zone.angle + zone.width / 2 - width / 2), width };
};
