import { describe, expect, it } from 'vitest';
import { BAND_GAP, breakBandsAt, placeBands } from '../../../../src/model/battle/effects/bands';

/** A seeded random, so the test is the same every run. */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

/** Degrees between two angles, the short way round. */
const apart = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

describe('placeBands', () => {
  it('places every stretch apart, never overlapping, however the random falls', () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const [count, width] of [[2, [45, 45]], [3, [30, 60]], [2, [100, 160]]] as [number, [number, number]][]) {
        const bands = placeBands(seeded(seed), count, width);
        expect(bands).toHaveLength(count);
        for (const [i, a] of bands.entries()) {
          for (const b of bands.slice(i + 1)) expect(apart(a.angle, b.angle)).toBeGreaterThanOrEqual((a.width + b.width) / 2 + BAND_GAP - 1e-9);
        }
      }
    }
  });
});

describe('breakBandsAt', () => {
  it('takes off the stretches the angle is in, and says when none was there', () => {
    const arcs = [{ angle: 0, width: 30 }, { angle: 180, width: 30 }];
    expect(breakBandsAt(arcs, 10)).toEqual({ left: [{ angle: 180, width: 30 }], broken: [{ angle: 0, width: 30 }] });
    expect(breakBandsAt(arcs, 90)).toEqual({ left: arcs, broken: null });
  });
});
