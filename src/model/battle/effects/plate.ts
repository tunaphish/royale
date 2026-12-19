import { inAnyArc } from '../zones';
import type { EnemyEffectModule } from './types';

/**
 * Plate: some of the enemy's own zones are plated, one of `sets` (zone
 * indices, `ZONES`' order) at random each round. A light blow (under
 * `heavyFrom` damage) that comes down on a plated zone does `takes` of its
 * damage (rounded); a heavy one goes through whole. Open zones take
 * everything. Drawn as armor.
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
