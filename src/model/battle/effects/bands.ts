import { inArc, type Arc } from '../ring';
import { randomBetween } from '../random';
import type { Checks } from './types';

/** The least room between two stretches, in degrees: they never touch, so two never read as one. */
export const BAND_GAP = 15;

/**
 * `count` stretches of the ring, each `width` degrees (a random amount in the
 * range), at random spots that never overlap: the ring is split into `count`
 * equal sectors from a random start, and each stretch lies somewhere in its
 * own, at least `BAND_GAP` from the next. Where armor and thorns lie for a round.
 */
export const placeBands = (random: () => number, count: number, width: [number, number]): Arc[] => {
  const start = random() * 360;
  const sector = 360 / count;
  const slack = Math.max(0, sector - width[1] - BAND_GAP);
  return Array.from({ length: count }, (_, i) => {
    const w = randomBetween(random, width);
    return { angle: (start + i * sector + random() * slack) % 360, width: w };
  });
};

/** Sunder at `angle`: the stretches it's in come down. What's left, and what broke (null: none was there). */
export const breakBandsAt = (arcs: Arc[], angle: number): { left: Arc[]; broken: Arc[] | null } => {
  const broken = arcs.filter((arc) => inArc(angle, arc));
  return { left: arcs.filter((arc) => !broken.includes(arc)), broken: broken.length > 0 ? broken : null };
};

/** Boot: `bands` stretches of up to `width[1]` fit on the ring apart. */
export const checkBands = (where: string, bands: number, width: [number, number], c: Checks): void => {
  c.whole(`${where}.bands`, bands, 1, 6);
  c.range(`${where}.width`, width);
  if (bands * (width[1] + BAND_GAP) > 360) c.fail(`${where}.width`, `${bands} stretches of up to ${width[1]}° don't fit on the ring ${BAND_GAP}° apart`);
};
