/**
 * The parts of a character's art that move, drawn over the still picture: each
 * has frames in `images/parts/<art>/<part>-<frame>.png`, cut out and see-through
 * where they change nothing. `x`, `y` is the frames' top left on the art, in the
 * art's own pixels; a part's frames all share it.
 *
 * Parts are drawn in the order of `RIG_PARTS`, so later ones cover earlier ones.
 */
export const RIG_PARTS = ['eyes', 'mouth', 'bangs'] as const;
export type RigPart = (typeof RIG_PARTS)[number];

/** Each part's frames besides the picture's own (open eyes, a closed mouth, hair at rest). */
export const RIG_FRAMES = {
  eyes: ['half', 'closed'],
  mouth: ['half', 'open'],
  // drawn by scripts/normal-maps/sway.py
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

export type RigDef = Partial<Record<RigPart, { x: number; y: number }>> & {
  chest?: ChestDef;
  /** Eyes that can glow (`data/eyeGlow.ts`): where `parts/<art>/glow.png` and `glow-half.png` go. */
  glow?: { x: number; y: number };
};

/** By image in `images/characters/`. Art that isn't here is a still picture. */
export const RIGS: Record<string, RigDef> = {
  'rena-test-2': {
    eyes: { x: 372, y: 372 },
    mouth: { x: 477, y: 522 },
    // off for now, its frames kept: bangs: { x: 423, y: 366 },
    // from under her chin to the bottom of her sash
    chest: { from: 627, top: 780, bottom: 990, to: 1220, pixel: 3 },
    glow: { x: 390, y: 375 },
  },
};

export const partKey = (art: string, part: RigPart, frame: string): string => `parts/${art}/${part}-${frame}`;

/** The light on and around glowing eyes, painted on black by scripts/normal-maps/glow.py. `half`: with their lids half down. */
export const glowKey = (art: string, half = false): string => `parts/${art}/glow${half ? '-half' : ''}`;

/** The images a rig needs that aren't there, for a warning. */
export const missingParts = (art: string, def: RigDef, exists: (key: string) => boolean): string[] =>
  RIG_PARTS.filter((part) => def[part])
    .flatMap((part) => RIG_FRAMES[part].flatMap((frame) => {
      const key = partKey(art, part, frame);
      return SHAPED_PARTS.includes(part) ? [key, `${key}_n`] : [key];
    }))
    .concat(def.glow ? [glowKey(art), glowKey(art, true)] : [])
    .filter((key) => !exists(key));
