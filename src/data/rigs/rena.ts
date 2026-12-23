import type { RigDef } from './types';

export const RENA_RIG: RigDef = {
  framing: { face: { x: 508, y: 468 }, crown: 117, chin: 602 },
  eyes: { x: 372, y: 372 },
  mouth: { x: 477, y: 522 },
  face: { x: 372, y: 336 },
  bangs: { x: 423, y: 366 },
  // from under her chin to the bottom of her sash
  chest: { from: 627, top: 780, bottom: 990, to: 1220, pixel: 3 },
  glow: { x: 390, y: 375 },
};
