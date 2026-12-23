import { describe, expect, it } from 'vitest';
import { RIG_FRAMES } from '../../../src/data/rigs';
import { Sway, SWAY_MS } from '../../../src/stage/rig/sway';

describe('Sway', () => {
  it('goes through every frame in order, then round again', () => {
    const sway = new Sway();
    const seen = [sway.step(0), ...RIG_FRAMES.bangs.map(() => sway.step(SWAY_MS))];
    expect(seen).toEqual([...RIG_FRAMES.bangs, RIG_FRAMES.bangs[0]]);
  });

  it('keeps its place through a long gap', () => {
    const sway = new Sway();
    expect(sway.step(SWAY_MS * (RIG_FRAMES.bangs.length * 3 + 2))).toBe(RIG_FRAMES.bangs[2]);
  });
});
