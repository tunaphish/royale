/** How a shattered thing flies apart. Speeds are shares of its height a second. */
export const SHATTER = {
  /** Outward, from slow to fast. */
  speed: [0.1, 0.55],
  /** Downward pull, a second. */
  gravity: 0.7,
  /** It hangs, cracked, for this share of the time before it flies. */
  hold: 0.1,
  /** Shards dim in this many steps. */
  steps: 4,
} as const;

/** A shard: where it was, as shares from the middle (-0.5 to 0.5), and a roll of its own (0 to 1). */
export interface Shard {
  x: number;
  y: number;
  roll: number;
}

/**
 * Where a shard is `t` (0 to 1) of the way through a shatter of `ms`, moved
 * by this many shares of the height, and how lit it still is. Writes into `out`.
 */
export function shardAt(shard: Shard, t: number, ms: number, out: { dx: number; dy: number; lit: number }): void {
  const { speed, gravity, hold, steps } = SHATTER;
  const flown = Math.max(t - hold, 0);
  const s = (flown * ms) / 1000;
  const away = Math.max(Math.hypot(shard.x, shard.y), 0.001);
  const v = speed[0] + (speed[1] - speed[0]) * shard.roll;
  out.dx = (shard.x / away) * v * s;
  out.dy = (shard.y / away) * v * s + (gravity * s * s) / 2;
  // the slow ones go out last
  const left = 1 - flown / (1 - hold) - 0.25 * shard.roll * Math.min(flown * 4, 1);
  out.lit = Math.max(Math.ceil(left * steps) / steps, 0);
}
