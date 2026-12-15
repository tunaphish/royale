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
