import { inArc } from '../ring';
import { inAnyArc } from '../zones';
import type { EnemyEffectModule } from './types';

/**
 * Plate: some of the enemy's own zones are plated, one of `sets` (zone
 * indices, `ZONES`' order) at random as each round starts. A light blow
 * (under `heavyFrom` damage) that comes down on a plated zone does `takes` of
 * its damage (rounded); a heavy one goes through whole. Open zones take
 * everything. Drawn as armor.
 *
 * It's built, so it can be broken and built again: the player's Sunder takes
 * it off the zone it hits, and each of the enemy's replating hits (`EnemyAttackDef.replate`)
 * that lands plates one open zone, at random, up to all four.
 */
export interface PlateEffect {
  kind: 'plate';
  sets: number[][];
  heavyFrom: number;
  takes: number;
}

export const plate: EnemyEffectModule<PlateEffect> = {
  kind: 'plate',
  start: (effect, _def, random, zones) => {
    const set = effect.sets[Math.min(effect.sets.length - 1, Math.floor(random() * effect.sets.length))];
    return { arcs: set.flatMap((i) => (zones[i] ? [{ angle: zones[i].angle, width: zones[i].width }] : [])) };
  },
  onBlow: (effect, { state }, blow) => {
    if (blow.damage >= effect.heavyFrom || !inAnyArc(blow.angle, state.arcs)) return null;
    return { armored: blow.damage - Math.round(blow.damage * effect.takes) };
  },
  sunder: (_effect, { state }, angle) => {
    const broken = state.arcs.filter((arc) => inArc(angle, arc));
    if (broken.length === 0) return null;
    state.arcs = state.arcs.filter((arc) => !broken.includes(arc));
    return broken;
  },
  replate: (_effect, { enemy, state }) => {
    const open = enemy.zones.filter((zone) => !state.arcs.some((arc) => arc.angle === zone.angle));
    if (open.length === 0) return null;
    const zone = open[Math.min(open.length - 1, Math.floor(enemy.random() * open.length))];
    const arc = { angle: zone.angle, width: zone.width };
    state.arcs = [...state.arcs, arc];
    return arc;
  },
  plated: (_effect, { state }) => state.arcs.length,
  check: (effect, where, c) => {
    if (effect.sets.length === 0) c.fail(`${where}.sets`, 'needs at least one set of zones');
    effect.sets.forEach((set, i) => {
      if (set.length === 0) c.fail(`${where}.sets[${i}]`, 'needs at least one zone');
      for (const zone of set) c.whole(`${where}.sets[${i}]`, zone, 0, 3);
    });
    c.positive(`${where}.heavyFrom`, effect.heavyFrom);
    if (!(effect.takes >= 0 && effect.takes < 1)) c.fail(`${where}.takes`, `must be 0 or more, under 1 (is ${effect.takes})`);
  },
};
