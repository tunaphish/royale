import { describe, expect, it } from 'vitest';
import { BIG_BLOW } from '../../../src/data/battle';
import type { DuelEvent } from '../../../src/model/battle/duel';
import { impactOf } from '../../../src/scenes/battle/impactOf';

const arc = { angle: 0, width: 30 };
const strike = (damage: number): DuelEvent => ({ kind: 'strike', crit: true, damage, arc, charged: false, halved: false, armored: 0, staggered: false });

describe('impactOf', () => {
  it('is for blows and Magic that do a lot, and staggers', () => {
    expect(impactOf(strike(BIG_BLOW))).toBe('blow');
    expect(impactOf(strike(BIG_BLOW - 1))).toBeNull();
    expect(impactOf({ kind: 'magic', arcs: [], damage: BIG_BLOW, at: arc })).toBe('blow');
    expect(impactOf({ kind: 'stagger', ms: 3000 })).toBe('stagger');
    expect(impactOf({ kind: 'charge' })).toBeNull();
  });
});
