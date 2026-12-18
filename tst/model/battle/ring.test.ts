import { describe, expect, it } from 'vitest';
import { angleBetween, angleFrom, countdownLeft, critArc, exponential, grownWidth, inArc, strikeAt, wrapAngle } from '../../../src/model/battle/ring';

const zones = [
  { name: 'head', angle: 0, width: 10, critWidth: 2 },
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

  it('crits only in the small band at the centre of a zone', () => {
    expect(strikeAt(90, zones)).toEqual({ zone: zones[1], crit: true });
    expect(strikeAt(92, zones)).toEqual({ zone: zones[1], crit: true });
    expect(strikeAt(87, zones)).toEqual({ zone: zones[1], crit: false });
    expect(strikeAt(100, zones)).toEqual({ zone: zones[1], crit: false });
  });

  it('crits across 0°', () => {
    expect(strikeAt(359.5, zones)?.crit).toBe(true);
    expect(strikeAt(357, zones)?.crit).toBe(false);
  });
});

describe('critArc', () => {
  it('sits at the centre', () => {
    expect(critArc(zones[1])).toEqual({ angle: 90, width: 4 });
  });
});

describe('exponential', () => {
  it('goes from 0 to 1, slow then steep', () => {
    expect(exponential(0)).toBe(0);
    expect(exponential(1)).toBeCloseTo(1);
    expect(exponential(0.5)).toBeLessThan(0.25);
    expect(exponential(0.9) - exponential(0.8)).toBeGreaterThan(exponential(0.2) - exponential(0.1));
  });
});

describe('grownWidth', () => {
  it('grows an arc out from nothing to whole over its time, easing out', () => {
    expect(grownWidth(30, 1000, 250, 1000)).toBe(0);
    expect(grownWidth(30, 1000, 250, 1125)).toBeGreaterThan(15);
    expect(grownWidth(30, 1000, 250, 1300)).toBe(30);
    // no growing: whole at once
    expect(grownWidth(30, 1000, 0, 900)).toBe(30);
  });
});

describe('countdownLeft', () => {
  it('is full until its start, then drains to empty when it ends', () => {
    expect(countdownLeft(1000, 2000, 500)).toBe(1);
    expect(countdownLeft(1000, 2000, 1500)).toBe(0.5);
    expect(countdownLeft(1000, 2000, 2500)).toBe(0);
  });
});
