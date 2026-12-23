import { describe, expect, it } from 'vitest';
import { castChannel } from '../../../src/model/battle/view';

const cast = { cast: true, shadow: false, answered: false, landed: false, revealAt: 1000, landsAt: 5000 };

describe('castChannel', () => {
  it('says how far the cast nearest to landing is', () => {
    expect(castChannel([cast, { ...cast, revealAt: 2000, landsAt: 10000 }], 3000)).toBe(0.5);
  });

  it('is null with no cast under way', () => {
    expect(castChannel([], 3000)).toBeNull();
    expect(castChannel([cast], 500)).toBeNull();
    for (const over of [{ cast: false }, { shadow: true }, { answered: true }, { landed: true }]) {
      expect(castChannel([{ ...cast, ...over }], 3000)).toBeNull();
    }
  });
});
