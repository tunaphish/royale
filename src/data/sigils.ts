import type { SigilLook } from '../stage/Sigil';

/**
 * Techniques that take shape behind the enemy who has them, by character: a
 * weapon in the same mana as their eyes (`glow` in `data/rigs/`), and what
 * lights them from behind. Break the technique and it shatters, and that light goes out.
 *
 * The art is made by `scripts/rigs/sigil.py`.
 */
export const SIGILS: Record<string, SigilLook> = {
  rena: {
    art: 'sigils/rena',
    at: [0.7, 0.53],
    height: 0.874,
    light: 'sigil-light',
    float: { rise: 0.008, ms: 4200 },
    pulse: { share: 0.22, ms: 2600 },
    formMs: 700,
    shatterMs: 1100,
  },
  // the owner's drawing: a needle of a cross, wound with thorned wire
  thief: {
    art: 'sigils/thief',
    at: [0.735, 0.46],
    height: 0.94,
    light: 'sigil-light-violet',
    float: { rise: 0.008, ms: 4200 },
    pulse: { share: 0.22, ms: 2600 },
    formMs: 700,
    shatterMs: 1100,
  },
};
