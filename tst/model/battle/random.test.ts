import { describe, expect, it } from 'vitest';
import { pickWeighted } from '../../../src/model/battle/random';

describe('pickWeighted', () => {
  const items = ['a', 'b', 'c'];
  const weights: Record<string, number> = { a: 1, b: 0, c: 3 };
  const pick = (roll: number) => pickWeighted(() => roll, items, (item) => weights[item]);

  it('picks by weight, skipping what weighs nothing', () => {
    // a takes the first quarter of the roll, c the rest; b never
    expect(pick(0)).toBe('a');
    expect(pick(0.24)).toBe('a');
    expect(pick(0.25)).toBe('c');
    expect(pick(0.99)).toBe('c');
  });

  it('picks nothing, without rolling, when nothing weighs anything', () => {
    let rolls = 0;
    expect(pickWeighted(() => (rolls++, 0), items, () => 0)).toBeNull();
    expect(pickWeighted(() => (rolls++, 0), [], () => 1)).toBeNull();
    expect(rolls).toBe(0);
  });

  it('takes the last it could pick if the roll runs off the end', () => {
    expect(pick(1)).toBe('c');
  });
});
