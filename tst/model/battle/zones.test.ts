import { describe, expect, it } from 'vitest';
import { inAnyArc, nearestZone, placeZones } from '../../../src/model/battle/zones';

describe('placeZones', () => {
  it('places zones from where their action aims, round the ring', () => {
    expect(placeZones([{ offset: 180, width: 60, critWidth: 14 }, { offset: -40, width: 20, critWidth: 4 }], 30)).toEqual([
      { angle: 210, width: 60, critWidth: 14 },
      { angle: 350, width: 20, critWidth: 4 },
    ]);
  });

  it('widens crit bands by focus, never past the zone', () => {
    expect(placeZones([{ offset: 0, width: 20, critWidth: 6 }, { offset: 90, width: 8, critWidth: 6 }], 0, 2)).toEqual([
      { angle: 0, width: 20, critWidth: 12 },
      { angle: 90, width: 8, critWidth: 8 },
    ]);
  });
});

describe('nearestZone', () => {
  it('finds the open zone nearest an angle, across 0°', () => {
    const zones = placeZones([{ offset: 10, width: 10, critWidth: 2 }, { offset: 180, width: 10, critWidth: 2 }], 0);
    expect(nearestZone(350, zones)).toBe(zones[0]);
    expect(nearestZone(200, zones)).toBe(zones[1]);
    expect(nearestZone(0, [])).toBeNull();
  });
});

describe('inAnyArc', () => {
  it('says whether an angle is inside any of the arcs', () => {
    const arcs = [{ angle: 0, width: 40 }, { angle: 180, width: 10 }];
    expect(inAnyArc(355, arcs)).toBe(true);
    expect(inAnyArc(183, arcs)).toBe(true);
    expect(inAnyArc(90, arcs)).toBe(false);
  });
});
