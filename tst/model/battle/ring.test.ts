import { describe, expect, it } from 'vitest';
import { angleBetween, angleFrom, critArc, inArc, strikeAt, wrapAngle } from '../../../src/model/battle/ring';

const zones = [
  { name: 'head', angle: 0, width: 10, critWidth: 3 },
  { name: 'arm', angle: 90, width: 20, critWidth: 4 },
];

describe('angles', () => {
  it('measures across 0°', () => {
    expect(angleBetween(355, 5)).toBe(10);
    expect(angleFrom(355, 5)).toBe(-10);
    expect(angleFrom(5, 355)).toBe(10);
    expect(wrapAngle(-10)).toBe(350);
    expect(wrapAngle(370)).toBe(10);
  });

  it('knows what is inside an arc', () => {
    expect(inArc(355, { angle: 5, width: 20 })).toBe(true);
    expect(inArc(340, { angle: 5, width: 20 })).toBe(false);
  });
});

describe('strikeAt', () => {
  it('misses outside every zone', () => {
    expect(strikeAt(45, zones)).toBeNull();
    expect(strikeAt(101, zones)).toBeNull();
  });

  it('crits only at the clockwise end of a zone', () => {
    expect(strikeAt(90, zones)).toEqual({ zone: zones[1], crit: false });
    expect(strikeAt(96, zones)).toEqual({ zone: zones[1], crit: true });
    expect(strikeAt(100, zones)).toEqual({ zone: zones[1], crit: true });
  });

  it('crits across 0°', () => {
    expect(strikeAt(3, zones)?.crit).toBe(true);
    expect(strikeAt(357, zones)?.crit).toBe(false);
  });

  it('widens the crit band with a bonus, up to the whole zone', () => {
    expect(strikeAt(90, zones)?.crit).toBe(false);
    expect(strikeAt(90, zones, 6)?.crit).toBe(true);
    expect(strikeAt(80, zones, 100)?.crit).toBe(true);
  });
});

describe('critArc', () => {
  it('sits at the clockwise end, widening with a bonus', () => {
    expect(critArc(zones[1])).toEqual({ angle: 98, width: 4 });
    expect(critArc(zones[1], 6)).toEqual({ angle: 95, width: 10 });
    expect(critArc({ angle: 0, width: 10, critWidth: 2 })).toEqual({ angle: 4, width: 2 });
  });
});
