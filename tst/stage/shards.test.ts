import { describe, expect, it } from 'vitest';
import { shardAt, SHATTER } from '../../src/stage/shards';

const at = (t: number, roll = 0.5) => {
  const out = { dx: 0, dy: 0, lit: 0 };
  shardAt({ x: 0.3, y: 0, roll }, t, 1000, out);
  return out;
};

describe('shardAt', () => {
  it('hangs whole for a moment, then flies outward and falls', () => {
    expect(at(SHATTER.hold)).toEqual({ dx: 0, dy: 0, lit: 1 });
    expect(at(0.6).dx).toBeGreaterThan(0);
    expect(at(0.9).dy).toBeGreaterThan(at(0.6).dy);
  });

  it('is out by the end, whatever its roll', () => {
    for (const roll of [0, 0.5, 1]) expect(at(1, roll).lit).toBe(0);
  });

  it('copes with a shard in the very middle', () => {
    const out = { dx: 0, dy: 0, lit: 0 };
    shardAt({ x: 0, y: 0, roll: 1 }, 0.5, 1000, out);
    expect(out.dx).toBe(0);
  });
});
