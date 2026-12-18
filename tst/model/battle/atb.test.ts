import { describe, expect, it } from 'vitest';
import { Atb } from '../../../src/model/battle/atb';

describe('Atb', () => {
  it('starts empty, or full in an ambush, and refills a bar every refillMs, up to full', () => {
    const atb = new Atb(3, 2500);
    expect(atb.value).toBe(0);
    atb.refill(2500);
    expect(atb.value).toBe(1);
    atb.refill(100000);
    expect(atb.value).toBe(3);
    expect(new Atb(3, 2500, true).value).toBe(3);
  });

  it('refills faster at a higher rate (Quick Hands)', () => {
    const atb = new Atb(3, 2500, false, 1.2);
    atb.refill(2500);
    expect(atb.value).toBeCloseTo(1.2);
  });

  it('can be spent below empty: overspent, locked out until it refills back to empty', () => {
    const atb = new Atb(3, 1000);
    atb.refill(1000);
    expect(atb.covers(2)).toBe(false);
    expect(atb.spend(2)).toBe(true);
    expect(atb.locked).toBe(true);
    expect(atb.spend(0.5)).toBe(false);
    atb.refill(1400);
    expect(atb.locked).toBe(true);
    atb.refill(200);
    expect(atb.locked).toBe(false);
  });

  it('gives a refund back, up to full', () => {
    const atb = new Atb(3, 1000, true);
    atb.spend(2);
    atb.refund(5);
    expect(atb.value).toBe(3);
  });
});
