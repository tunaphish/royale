import { describe, expect, it } from 'vitest';
import { LensState, type LensMotion } from '../../src/fx/lensMotion';

const MOTION: LensMotion = { bulge: 0.5, curve: 2, spring: { speed: 4, damping: 0.45 } };

describe('LensState', () => {
  it('swells with what is held, late, and no further than full', () => {
    const lens = new LensState();
    const at = (hold: number) => {
      lens.step(MOTION, hold, 16);
      return lens.amount;
    };
    expect(at(0)).toBe(0);
    expect(at(0.5)).toBeCloseTo(0.125);
    expect(at(1)).toBeCloseTo(0.5);
    expect(at(1.4)).toBeCloseTo(0.5);
  });

  it('springs back past flat when let go, then lies still', () => {
    for (const frame of [16, 33, 100]) {
      const lens = new LensState();
      lens.step(MOTION, 1, 16);
      let lowest = 0;
      for (let t = 0; t < 1500; t += frame) {
        lens.step(MOTION, null, frame);
        expect(Math.abs(lens.amount)).toBeLessThan(0.5);
        lowest = Math.min(lowest, lens.amount);
      }
      expect(lowest).toBeLessThan(-0.03);
      expect(lens.amount).toBe(0);
    }
  });

  it('stays flat when nothing was held', () => {
    const lens = new LensState();
    lens.step(MOTION, null, 16);
    expect(lens.amount).toBe(0);
  });
});
