import { patternTimes } from './enemy';
import type { EnemyAttackDef } from './types';

/**
 * How long before each of an attack's hits lands the indicator, running at
 * `speed` (degrees a second) from where the attack aimed (the indicator, as
 * the arcs start out), first gets inside its arc: the window to evade it, or
 * to strike a cast, in ms. 0 or less: out of reach.
 */
export const evadeWindows = (attack: EnemyAttackDef, speed: number): number[] => {
  const times = attack.hits.length > 1 ? patternTimes(attack, 0, 1) : null;
  return attack.hits.map((hit, i) => {
    const landsAt = times ? times.startsAt + times.beats[i] : hit.windupMs;
    const nearEdge = (((hit.offset - hit.width / 2) % 360) + 360) % 360;
    return landsAt - (nearEdge / speed) * 1000;
  });
};
