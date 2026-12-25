import type { RigDef } from './types';

/** Drawn whole, at drawn size, with hair layers (docs/living/RIG_ART.md). The numbers are what scripts/rigs/layers.py prints. */
export const THIEF_RIG: RigDef = {
  framing: { face: { x: 320, y: 237 }, crown: 120, chin: 282 },
  eyes: { x: 265, y: 196 },
  mouth: { x: 294, y: 251 },
  face: { x: 265, y: 184 },
  // from under her chin to her waist
  chest: { from: 290, top: 345, bottom: 420, to: 510, pixel: 1 },
  landed: true,
  glow: { x: 286, y: 207 },
  hair: {
    front: { x: 221, y: 118, width: 190, height: 190, left: 0 },
    back: { x: 113, y: 222, width: 285, height: 713, left: 190 },
    reach: { front: 3, back: 16 },
  },
};
