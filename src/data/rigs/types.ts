import type { HairLayers, HairSheetPart } from '../../fx/types';
import type { Framing } from '../framing';

/**
 * The parts of a character's art that move, drawn over the still one (`base.png`): each
 * has frames in `images/rigs/<name>/<part>-<frame>.png`, cut out and see-through
 * where they change nothing. `x`, `y` is the frames' top left on the art, in the
 * art's own pixels; a part's frames all share it.
 *
 * Parts are drawn in the order of `RIG_PARTS`, so later ones cover earlier ones.
 */
export const RIG_PARTS = ['eyes', 'mouth', 'face', 'bangs'] as const;
export type RigPart = (typeof RIG_PARTS)[number];
export type Expression = (typeof RIG_FRAMES.face)[number];

/** Each part's frames besides the picture's own (open eyes, a closed mouth, hair at rest). */
export const RIG_FRAMES = {
  eyes: ['half', 'closed'],
  mouth: ['half', 'open'],
  // an expression: eyes, brows and mouth in one. While one is up, the eyes and mouth hold still under it.
  // `hurt`: hit. `landed`: their own blow just hurt the player (only if the rig has it, `RigDef.landed`)
  face: ['hurt', 'landed'],
  // drawn by scripts/rigs/sway.py
  bangs: ['1', '2', '3', '4', '5', '6', '7', '8'],
} as const satisfies Record<RigPart, readonly string[]>;

/**
 * Parts that change the art's shape, not just its paint: each frame has its own
 * normal map (`<frame>_n.png`). The face is one smooth shape, so eyes and mouths share its map.
 */
export const SHAPED_PARTS: readonly RigPart[] = ['bangs'];

/**
 * Where a breath lifts the art, as rows of it from the top, in its own pixels:
 * nothing moves above `from` or below `to`, and everything between `top` and
 * `bottom` moves the whole way. `pixel` is the size of one drawn pixel, so rows
 * move by whole ones.
 */
export type ChestDef = { from: number; top: number; bottom: number; to: number; pixel: number };

/**
 * Hair in layers of its own, in front of the art and behind it, swayed by the
 * game (`images/rigs/<name>/hair.png`, `hair_n.png`, `hair-sway.png`): the numbers
 * scripts/rigs/layers.py prints. `reach` is how far the tips go to each side, in drawn pixels.
 */
export type HairDef = { front: HairSheetPart; back: HairSheetPart; reach: { front: number; back: number } };

export type RigDef = Partial<Record<RigPart, { x: number; y: number }>> & {
  /** Where the face is on `base.png`: rigs are close-ups. */
  framing: Framing;
  chest?: ChestDef;
  hair?: HairDef;
  /** They have a face for hurting the player (`face-landed.png`, and `glow-landed.png` if their eyes glow). Without it their face stays as it is. */
  landed?: true;
  /** Still being made: only the FX lab uses it, and the character keeps their still picture everywhere else. */
  draft?: boolean;
  /** Eyes that can glow (`eyeGlow.ts`): where `glow.png` and the ones for covered eyes (`GLOW_COVERS`) go. */
  glow?: { x: number; y: number };
};

/** A rig's picture with nothing moved: eyes open, mouth closed. Its normal map is `base_n`. */
export const baseKey = (name: string): string => `rigs/${name}/base`;

export const hairKey = (name: string): string => `rigs/${name}/hair`;

/** A rig's hair as the lit material takes it. */
export const hairLayers = (name: string, { front, back }: HairDef): HairLayers => ({ key: hairKey(name), front, back });

export const partKey = (name: string, part: RigPart, frame: string): string => `rigs/${name}/${part}-${frame}`;

/** The light on and around glowing eyes, painted on black by scripts/rigs/glow.py. `covered`: with what that frame covers cut out. */
export const glowKey = (name: string, covered?: GlowCover): string => `rigs/${name}/glow${covered ? `-${covered}` : ''}`;

/** Frames that leave part of a glowing eye showing: lids half down, and the expressions. */
export const GLOW_COVERS = ['half', 'hurt', 'landed'] as const;
export type GlowCover = (typeof GLOW_COVERS)[number];

/** Whether a rig has a frame: all of a part's, but for the expressions it can do without. */
export const hasFrame = (def: RigDef, frame: string): boolean => frame !== 'landed' || !!def.landed;
