import { describe, expect, it } from 'vitest';
import { Opening, OPENING_BEATS } from '../../../src/scenes/battle/opening';
import { OPENING } from '../../../src/data/battleLook';

const TIMES = { eyes: 100, technique: 200, ring: 300, ignite: 400, fight: 500 };

describe('Opening', () => {
  it('brings each beat once, in order', () => {
    const opening = new Opening(TIMES);
    expect(opening.step(99)).toEqual([]);
    expect(opening.step(1)).toEqual(['eyes']);
    expect(opening.past('eyes')).toBe(true);
    expect(opening.past('technique')).toBe(false);
    expect(opening.step(250)).toEqual(['technique', 'ring']);
    expect(opening.over).toBe(false);
    expect(opening.step(1000)).toEqual(['ignite', 'fight']);
    expect(opening.over).toBe(true);
    expect(opening.step(1000)).toEqual([]);
  });

  it('skips to the fight, missing no beat', () => {
    const opening = new Opening(TIMES);
    opening.step(150);
    expect(opening.skip()).toEqual(['technique', 'ring', 'ignite', 'fight']);
    expect(opening.skip()).toEqual([]);
  });

  it("the game's own times are in order", () => {
    const times = OPENING_BEATS.map((beat) => OPENING.times[beat]);
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});
