import { seededRoll } from '../random';
import { neighbours, restSites } from './map';
import type { RoyaleMap, RunState, Tuning } from './types';

/**
 * Safe zones: each rest site and its linked nodes. One by one, rest sites are
 * marked, then go out; the last is the final zone, which later shrinks to its
 * rest site alone. Outside every safe zone, students take damage each tick.
 */

export type ZoneSchedule = Pick<RunState, 'zones' | 'final'>;

/** Which rest sites go out, in what order and when, and which is the final one. Seeded. */
export const zoneSchedule = (map: RoyaleMap, seed: number, tuning: Tuning): ZoneSchedule => {
  const order = restSites(map)
    .map((site) => ({ site, roll: seededRoll(seed, 'zones', site) }))
    .sort((a, b) => a.roll - b.roll)
    .map(({ site }) => site);
  const final = order.pop() ?? '';
  const { firstMark, every, warning } = tuning.zones;
  return {
    final,
    zones: order.map((site, i) => ({ site, markedAt: firstMark + i * every, outAt: firstMark + i * every + warning })),
  };
};

export type SiteStatus = 'open' | 'marked' | 'out';

export const siteStatus = (run: RunState, site: string): SiteStatus => {
  const zone = run.zones.find((z) => z.site === site);
  if (!zone || run.tick < zone.markedAt) return 'open';
  return run.tick < zone.outAt ? 'marked' : 'out';
};

/** Rest sites still standing: open or marked. */
export const standingSites = (run: RunState): string[] =>
  [...run.zones.map((z) => z.site), run.final].filter((site) => site && siteStatus(run, site) !== 'out');

export const shrunk = (run: RunState, tuning: Tuning): boolean => run.tick >= tuning.zones.shrinkAt;

/** Every node inside a safe zone now. */
export const safeNodes = (run: RunState, tuning: Tuning): Set<string> => {
  if (shrunk(run, tuning)) return new Set(run.final ? [run.final] : []);
  const safe = new Set<string>();
  for (const site of standingSites(run)) {
    safe.add(site);
    for (const next of neighbours(run.map, site)) safe.add(next);
  }
  return safe;
};

/**
 * Where students head: the safe zones of rest sites that aren't marked. Once
 * every other site is marked or out, the final zone. Students know where it
 * is; only the player has to find out.
 */
export const goodNodes = (run: RunState, tuning: Tuning): Set<string> => {
  if (shrunk(run, tuning)) return new Set([run.final]);
  const open = standingSites(run).filter((site) => siteStatus(run, site) === 'open');
  const sites = open.length > 0 ? open : [run.final];
  const good = new Set<string>();
  for (const site of sites) {
    good.add(site);
    for (const next of neighbours(run.map, site)) good.add(next);
  }
  return good;
};

/** Damage per tick outside the safe zone: more for every rest site gone. */
export const zoneDamage = (run: RunState, tuning: Tuning): number =>
  tuning.zones.damage + tuning.zones.perSiteOut * run.zones.filter((z) => run.tick >= z.outAt).length;
