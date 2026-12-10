import { describe, expect, it } from 'vitest';
import { gaugeSegments, refillStamina } from '../../../src/model/battle/vitals';

describe('stamina', () => {
  it('refills up to the most, from below zero too', () => {
    expect(refillStamina(1, 1, 0.4, 3)).toBeCloseTo(1.4);
    expect(refillStamina(2.9, 1, 0.4, 3)).toBe(3);
    expect(refillStamina(-1, 1, 0.4, 3)).toBeCloseTo(-0.6);
  });

  it('draws as segments filling in turn, with debt red from the left', () => {
    expect(gaugeSegments(1.5, 3)).toEqual([{ fill: 1, debt: 0 }, { fill: 0.5, debt: 0 }, { fill: 0, debt: 0 }]);
    expect(gaugeSegments(-1.5, 3)).toEqual([{ fill: 0, debt: 1 }, { fill: 0, debt: 0.5 }, { fill: 0, debt: 0 }]);
  });
});
