/**
 * What moves in a still (`images/stills/`), by its key. One that isn't here
 * holds still. Everything is in the picture's own pixels, from its top left.
 */
export interface StillMotion {
  /** The size of one drawn pixel: what moves goes by whole ones. */
  pixel: number;
  /** How long one sway takes, there and back, in ms. */
  swayMs: number;
  /** What the wind moves: hair, sleeves, tassels. At most `MAX_BREEZES`. Keep them off faces, hands and hard edges: everything inside bends. */
  breezes: Breeze[];
  /** Light that wavers: `<key>_glow.png`, painted on black, as large as the still (`scripts/stills/glow.py`). `fire` never settles; `glint` flashes once each `ms`. */
  glow?: { kind: 'fire' | 'glint'; ms: number; low: number; high: number };
}

export interface Breeze {
  /** The middle, which moves most, and how far out it fades to nothing. */
  at: [number, number];
  size: [number, number];
  /** How far the middle goes each way. */
  move: [number, number];
  /** How late it is, 0 to 1 of a sway. */
  lag?: number;
  /** The length of the wave running through it, across the way it moves: for long hair. Below 0 it runs the other way. Without it, it moves as one. */
  wave?: number;
}

/** As many as the shader has room for (`fx/shaders/front.ts`). */
export const MAX_BREEZES = 6;

export const STILLS: Record<string, StillMotion> = {
  'rena-profile': {
    pixel: 3,
    swayMs: 4200,
    breezes: [
      // the strands in the light, past her face
      { at: [870, 330], size: [85, 330], move: [11, 0], wave: 700 },
      { at: [105, 660], size: [110, 230], move: [11, 0], lag: 0.15 },
      { at: [560, 1110], size: [170, 170], move: [10, 0], lag: 0.3, wave: 500 },
      { at: [270, 1150], size: [120, 260], move: [8, 0], lag: 0.4, wave: 700 },
    ],
  },
  'rena-draw': {
    pixel: 3,
    swayMs: 2200,
    breezes: [
      { at: [110, 330], size: [170, 150], move: [0, 14], wave: 300 },
      { at: [90, 470], size: [170, 110], move: [0, 13], lag: 0.25, wave: 300 },
      { at: [850, 420], size: [130, 170], move: [0, 15], lag: 0.1, wave: -320 },
      { at: [272, 380], size: [60, 60], move: [9, 0], lag: 0.2 },
      { at: [642, 850], size: [55, 60], move: [8, 0], lag: 0.3 },
      { at: [850, 1130], size: [140, 170], move: [9, 0], lag: 0.4 },
    ],
    // the blade, and what it lights
    glow: { kind: 'fire', ms: 900, low: 0.15, high: 1 },
  },
};
