import { describe, expect, it } from 'vitest';
import { HAIR_SWAY_MS, HairSway } from '../../../src/stage/rig/hairSway';

describe('HairSway', () => {
  it('goes round once in its time', () => {
    const hair = new HairSway();
    hair.step(HAIR_SWAY_MS / 4, false);
    expect(hair.phase).toBeCloseTo(Math.PI / 2);
    hair.step(HAIR_SWAY_MS, false);
    expect(hair.phase).toBeCloseTo(Math.PI / 2);
  });

  it('swings once for each blow, from when it lands', () => {
    const hair = new HairSway();
    expect(hair.sinceHit).toBeGreaterThan(100);
    hair.step(16, true);
    expect(hair.sinceHit).toBe(0);
    hair.step(500, true);
    expect(hair.sinceHit).toBeCloseTo(0.5);
    hair.step(500, false);
    hair.step(16, true);
    expect(hair.sinceHit).toBe(0);
  });
});
