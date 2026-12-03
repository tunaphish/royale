import { describe, expect, it } from 'vitest';
import { TUNING } from '../../../src/data/royale/tuning';
import { distances, generateMap, neighbours, restSites, stepToward } from '../../../src/model/royale/map';

describe('generateMap', () => {
  const seeds = [1, 2, 3, 42, 1234, 99999];

  it('is the same for the same seed', () => {
    expect(generateMap(7, TUNING, ['beast'], ['shrine'])).toEqual(generateMap(7, TUNING, ['beast'], ['shrine']));
  });

  it.each(seeds)('seed %i: about one act of nodes, all connected, rest sites spread out', (seed) => {
    const map = generateMap(seed, TUNING, ['beast'], ['shrine']);
    const ids = Object.keys(map.nodes);
    expect(ids.length).toBeGreaterThanOrEqual(TUNING.rows * TUNING.perRow[0]);
    expect(ids.length).toBeLessThanOrEqual(TUNING.rows * TUNING.perRow[1]);
    expect(Object.keys(distances(map, [ids[0]]))).toHaveLength(ids.length);
    const sites = restSites(map);
    expect(sites).toHaveLength(TUNING.restSites);
    expect(new Set(sites.map((id) => map.nodes[id].row)).size).toBe(TUNING.restSites);
    for (const node of Object.values(map.nodes)) {
      if (node.kind === 'fauna') expect(node.fauna).toBe('beast');
      if (node.kind === 'event') expect(node.event).toBe('shrine');
    }
  });

  it('links both ways', () => {
    const map = generateMap(5, TUNING, [], []);
    for (const [a, b] of map.links) {
      expect(neighbours(map, a)).toContain(b);
      expect(neighbours(map, b)).toContain(a);
    }
  });

  it('turns fauna and events into empty nodes when there are none', () => {
    const map = generateMap(5, TUNING, [], []);
    expect(Object.values(map.nodes).some((node) => node.kind === 'fauna' || node.kind === 'event')).toBe(false);
  });
});

describe('stepToward', () => {
  it('steps one link closer, or stays when already there', () => {
    const map = generateMap(3, TUNING, [], []);
    const ids = Object.keys(map.nodes);
    const from = ids[0];
    const target = ids[ids.length - 1];
    const before = distances(map, [target])[from];
    const next = stepToward(map, from, [target]);
    expect(distances(map, [target])[next]).toBe(before - 1);
    expect(stepToward(map, target, [target])).toBe(target);
  });
});
