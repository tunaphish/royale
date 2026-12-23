import { describe, expect, it } from 'vitest';
import { Blink, BLINK, type Eyes } from '../../../src/stage/rig/blink';

/** The eyes every 10ms, as runs: how they are, and for how long. */
const runs = (blink: Blink, ms: number): [Eyes, number][] => {
  const out: [Eyes, number][] = [];
  for (let t = 0; t < ms; t += 10) {
    const eyes = blink.step(10);
    const last = out[out.length - 1];
    if (last?.[0] === eyes) last[1] += 10;
    else out.push([eyes, 10]);
  }
  return out;
};

describe('Blink', () => {
  it('closes and opens through the half frame, then waits', () => {
    // 0.5: a 4s gap, and no second blink
    expect(runs(new Blink(() => 0.5), 5000).slice(0, 5).map(([eyes]) => eyes)).toEqual(['open', 'half', 'closed', 'half', 'open']);
    expect(runs(new Blink(() => 0.5), 9000).slice(1, 5)).toEqual([['half', 50], ['closed', 90], ['half', 60], ['open', 4000]]);
  });

  it('sometimes blinks twice, never three times in a row', () => {
    // 0: the shortest gap, and always another blink when there can be one
    const opens = runs(new Blink(() => 0), 6000).filter(([eyes]) => eyes === 'open').slice(1, 3);
    expect(opens).toEqual([['open', BLINK.again.ms], ['open', BLINK.gap.min]]);
  });

  it('keeps up after a long frame', () => {
    const blink = new Blink(() => 0.5);
    expect(blink.step(4010)).toBe('half');
    expect(blink.step(10_000)).toBeDefined();
  });
});
