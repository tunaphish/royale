import type { Arc } from '../ring';
import { randomBetween } from '../random';

/**
 * `count` stretches of the ring at random angles, each `width` degrees (a
 * random amount in the range): where armor and thorns lie for a round.
 */
export const placeBands = (random: () => number, count: number, width: [number, number]): Arc[] =>
  Array.from({ length: count }, () => ({ angle: random() * 360, width: randomBetween(random, width) }));
