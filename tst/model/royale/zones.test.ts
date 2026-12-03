import { describe, expect, it } from 'vitest';
import { TUNING } from '../../../src/data/royale/tuning';
import { newRun } from '../../../src/model/royale/run';
import { goodNodes, safeNodes, siteStatus, zoneDamage } from '../../../src/model/royale/zones';
import { neighbours } from '../../../src/model/royale/map';
import { context } from './helpers';

const run = () => newRun(context(), { seed: 11, week: 1, playerHp: 100 });

describe('zones', () => {
  it('marks a rest site every few ticks and puts it out after the warning', () => {
    const r = run();
    expect(r.zones).toHaveLength(TUNING.restSites - 1);
    const [first, second] = r.zones;
    expect(first.markedAt).toBe(TUNING.zones.firstMark);
    expect(second.markedAt).toBe(TUNING.zones.firstMark + TUNING.zones.every);
    expect(first.outAt).toBe(first.markedAt + TUNING.zones.warning);
    r.tick = first.markedAt - 1;
    expect(siteStatus(r, first.site)).toBe('open');
    r.tick = first.markedAt;
    expect(siteStatus(r, first.site)).toBe('marked');
    r.tick = first.outAt;
    expect(siteStatus(r, first.site)).toBe('out');
  });

  it('keeps a rest site and its links safe until it goes out; students leave marked ones', () => {
    const r = run();
    const { site, markedAt, outAt } = r.zones[0];
    r.tick = markedAt;
    expect(safeNodes(r, TUNING).has(site)).toBe(true);
    expect(goodNodes(r, TUNING).has(site)).toBe(false);
    r.tick = outAt;
    // the site itself is gone, unless another site's zone covers it
    const stillCovered = [...r.zones.slice(1).map((z) => z.site), r.final].some((other) => neighbours(r.map, other).includes(site));
    expect(safeNodes(r, TUNING).has(site)).toBe(stillCovered);
  });

  it('shrinks to the final rest site alone', () => {
    const r = run();
    r.tick = TUNING.zones.shrinkAt;
    expect([...safeNodes(r, TUNING)]).toEqual([r.final]);
  });

  it('hurts more for every rest site gone', () => {
    const r = run();
    expect(zoneDamage(r, TUNING)).toBe(TUNING.zones.damage);
    r.tick = r.zones[1].outAt;
    expect(zoneDamage(r, TUNING)).toBe(TUNING.zones.damage + 2 * TUNING.zones.perSiteOut);
  });
});
