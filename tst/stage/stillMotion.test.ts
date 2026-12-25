import { describe, expect, it } from 'vitest';
import { IMAGES } from '../../src/assets/manifest';
import { MAX_BREEZES, STILLS } from '../../src/data/stills';
import { StillMover } from '../../src/stage/stillMotion';

describe.each(Object.entries(STILLS))('still "%s"', (key, def) => {
  it('has its picture, and its glow if it has one', () => {
    expect(IMAGES).toHaveProperty([`stills/${key}`]);
    if (def.glow) expect(IMAGES).toHaveProperty([`stills/${key}_glow`]);
  });

  it('bends without folding over', () => {
    expect(def.breezes.length).toBeLessThanOrEqual(MAX_BREEZES);
    // the steepest a breeze gets, from its middle to its edge, stays well under one pixel per pixel
    for (const { size, move } of def.breezes) expect(1.5 * Math.hypot(...move) / Math.min(...size)).toBeLessThan(0.5);
  });

  it('keeps its glow in range', () => {
    const mover = new StillMover(def);
    for (let t = 0; t < 10000; t += 16) {
      mover.step(16);
      expect(mover.glow).toBeGreaterThanOrEqual(0);
      expect(mover.glow).toBeLessThanOrEqual(1);
    }
  });
});
