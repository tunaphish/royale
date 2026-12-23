import { describe, expect, it } from 'vitest';
import { ImpactState } from '../../src/fx/impactMotion';

const TIMING = { holdMs: 100, flipMs: 50, apartMs: 1000 };

describe('ImpactState', () => {
  it('holds, flips once, and is over', () => {
    const impact = new ImpactState();
    expect(impact.beat(TIMING, 500)).toBeNull();
    expect(impact.start(TIMING, 500)).toBe(true);
    expect([500, 599, 600, 649, 650].map((now) => impact.beat(TIMING, now))).toEqual(['hold', 'hold', 'flip', 'flip', null]);
  });

  it('never strobes: one too soon after the last does not start', () => {
    const impact = new ImpactState();
    impact.start(TIMING, 0);
    expect(impact.start(TIMING, 999)).toBe(false);
    expect(impact.beat(TIMING, 999)).toBeNull();
    expect(impact.start(TIMING, 1000)).toBe(true);
  });
});
