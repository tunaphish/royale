/** Random picks for the battle's rules, from a `random` the round is given (seeded in tests). */

/** A number in `[min, max]`. */
export const randomBetween = (random: () => number, [min, max]: [number, number]): number => min + random() * (max - min);

/** A whole number from `min` to `max`, both included. */
export const randomCount = (random: () => number, [min, max]: [number, number]): number => min + Math.floor(random() * (max - min + 1));

/** Shuffles in place (Fisher–Yates). */
export const shuffle = <T>(random: () => number, items: T[]): T[] => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};

/**
 * One of `items` at random, each as likely as its weight (none with a weight of 0 or less): null if no weight is
 * over 0. Takes one roll of `random`, and only when there's something to pick.
 */
export const pickWeighted = <T>(random: () => number, items: readonly T[], weightOf: (item: T) => number): T | null => {
  const weights = items.map(weightOf);
  let total = 0;
  for (const weight of weights) if (weight > 0) total += weight;
  if (total <= 0) return null;
  let roll = random() * total;
  let last: T | null = null;
  for (let i = 0; i < items.length; i++) {
    if (weights[i] <= 0) continue;
    last = items[i];
    roll -= weights[i];
    if (roll < 0) return items[i];
  }
  // rounding: the roll ran off the end
  return last;
};
