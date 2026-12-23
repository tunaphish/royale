import { describe, expect, it } from 'vitest';
import { EYE_GLOW } from '../../../src/data/rigs/eyeGlow';
import { Glow } from '../../../src/stage/rig/glow';

const run = (glow: Glow, ms: number, target: number): number[] =>
  Array.from({ length: Math.ceil(ms / 10) }, () => glow.step(10, target));

describe('Glow', () => {
  it('stays dark until told', () => {
    expect(Math.max(...run(new Glow(), 1000, 0))).toBe(0);
  });

  it('lights up, wavers, and goes out quickly', () => {
    const glow = new Glow();
    expect(glow.step(EYE_GLOW.inMs / 10, 1)).toBeCloseTo(0.1, 1);
    run(glow, EYE_GLOW.inMs, 1);
    const lit = run(glow, EYE_GLOW.pulse.ms, 1);
    expect(Math.max(...lit)).toBeCloseTo(1, 2);
    expect(Math.min(...lit)).toBeCloseTo(1 - EYE_GLOW.pulse.share, 2);
    expect(run(glow, EYE_GLOW.outMs + 10, 0).pop()).toBe(0);
  });
});
