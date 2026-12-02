import { describe, expect, it } from 'vitest';
import { angleBetween, angleFrom, critArc, damageTaken, gaugeSegments, inDebt, refill, strikeAt } from '../../src/model/battle';

const zones = [
  { name: 'head', angle: 0, width: 10, critWidth: 3 },
  { name: 'arm', angle: 90, width: 20, critWidth: 4 },
];

describe('angles', () => {
  it('measures across 0°', () => {
    expect(angleBetween(355, 5)).toBe(10);
    expect(angleFrom(355, 5)).toBe(-10);
    expect(angleFrom(5, 355)).toBe(10);
  });
});

describe('strikeAt', () => {
  it('misses outside every zone', () => {
    expect(strikeAt(45, zones)).toBeNull();
    expect(strikeAt(101, zones)).toBeNull();
  });

  it('crits only at the clockwise end of a zone', () => {
    expect(strikeAt(80, zones)).toEqual({ zone: zones[1], crit: false });
    expect(strikeAt(90, zones)).toEqual({ zone: zones[1], crit: false });
    expect(strikeAt(96, zones)).toEqual({ zone: zones[1], crit: true });
    expect(strikeAt(100, zones)).toEqual({ zone: zones[1], crit: true });
  });

  it('crits across 0°', () => {
    expect(strikeAt(3, zones)?.crit).toBe(true);
    expect(strikeAt(357, zones)?.crit).toBe(false);
  });
});

describe('critArc', () => {
  it('sits at the clockwise end', () => {
    expect(critArc(zones[1])).toEqual({ angle: 98, width: 4 });
    expect(critArc({ angle: 0, width: 10, critWidth: 2 })).toEqual({ angle: 4, width: 2 });
  });
});

describe('ATB', () => {
  it('refills up to the bars', () => {
    expect(refill(-1, 1, 2, 3)).toBe(-0.5);
    expect(refill(2.9, 1, 2, 3)).toBe(3);
  });

  it('is in debt only below zero', () => {
    expect(inDebt(0)).toBe(false);
    expect(inDebt(-0.01)).toBe(true);
  });

  it('doubles damage in debt, after block', () => {
    expect(damageTaken(10, { blockReduction: 0, atb: 1, debtDamage: 2 })).toBe(10);
    expect(damageTaken(10, { blockReduction: 0, atb: -0.5, debtDamage: 2 })).toBe(20);
    expect(damageTaken(10, { blockReduction: 6, atb: -1, debtDamage: 2 })).toBe(8);
    expect(damageTaken(4, { blockReduction: 6, atb: 1, debtDamage: 2 })).toBe(0);
  });

  it('splits the gauge into segments', () => {
    expect(gaugeSegments(1.5, 3)).toEqual([
      { fill: 1, debt: 0 },
      { fill: 0.5, debt: 0 },
      { fill: 0, debt: 0 },
    ]);
    expect(gaugeSegments(-1.25, 3)).toEqual([
      { fill: 0, debt: 1 },
      { fill: 0, debt: 0.25 },
      { fill: 0, debt: 0 },
    ]);
  });
});
