/**
 * The enemy's hit zones: where the player's blows land, four fixed zones at
 * the ring's diagonals (`ZONES`), with no limbs. Pure, so it's tested on its own.
 */
import { angleBetween, inArc, wrapAngle, type Zone } from './ring';
import type { ZoneDef } from './types';

/**
 * Zones on the ring, from `aim` (a ring angle: 0 for the fixed zones): each
 * crit band `critScale` times as wide (focus), at most the zone.
 */
export const placeZones = (defs: readonly ZoneDef[], aim: number, critScale = 1): Zone[] =>
  defs.map((def) => ({
    angle: wrapAngle(aim + def.offset),
    width: def.width,
    critWidth: Math.min(def.width, def.critWidth * critScale),
  }));

/** The zone nearest an angle on the ring, if there are any. */
export const nearestZone = (angle: number, zones: readonly Zone[]): Zone | null => {
  let nearest: Zone | null = null;
  let best = Infinity;
  for (const zone of zones) {
    const away = angleBetween(angle, zone.angle);
    if (away < best) {
      best = away;
      nearest = zone;
    }
  }
  return nearest;
};

/** Whether `angle` is inside any of the arcs (armor's bands, thorns). */
export const inAnyArc = (angle: number, arcs: readonly { angle: number; width: number }[]): boolean => arcs.some((arc) => inArc(angle, arc));
