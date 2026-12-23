import { describe, expect, it } from 'vitest';
import { BREATHS, type BreathId } from '../../../src/data/rigs/breathing';
import { Breath, breathShape } from '../../../src/stage/rig/breath';

const lifts = (breath: Breath, id: BreathId, ms: number): number[] =>
  Array.from({ length: Math.round(ms / 16) }, () => breath.step(16, BREATHS[id]));

describe('breathShape', () => {
  it('fills, then empties, and meets itself at the ends', () => {
    expect(breathShape(0)).toBe(0);
    expect(breathShape(0.4)).toBe(1);
    expect(breathShape(0.99)).toBe(0);
  });
});

describe('Breath', () => {
  it('rises as far as the breath says, and back down', () => {
    const calm = lifts(new Breath(), 'calm', BREATHS.calm.ms);
    expect(Math.max(...calm)).toBeCloseTo(BREATHS.calm.lift, 1);
    expect(Math.min(...calm)).toBeCloseTo(0, 1);
  });

  it('goes deeper when asked, without jumping', () => {
    const breath = new Breath();
    const all = [...lifts(breath, 'calm', 1500), ...lifts(breath, 'heavy', 8000)];
    expect(Math.max(...all)).toBeCloseTo(BREATHS.heavy.lift, 1);
    all.slice(1).forEach((lift, i) => expect(Math.abs(lift - all[i])).toBeLessThan(0.3));
  });

  it('settles to stillness', () => {
    const breath = new Breath();
    lifts(breath, 'deep', 3000);
    lifts(breath, 'none', 12000);
    expect(Math.max(...lifts(breath, 'none', 4000))).toBeLessThan(0.01);
  });
});
