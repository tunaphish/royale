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

export type RigDef = Partial<Record<RigPart, { x: number; y: number }>>;

/** By image in `images/characters/`. Art that isn't here is a still picture. */
export const RIGS: Record<string, RigDef> = {
  'rena-test-2': { eyes: { x: 372, y: 372 }, mouth: { x: 477, y: 522 }, bangs: { x: 423, y: 366 } },
};

export const partKey = (art: string, part: RigPart, frame: string): string => `parts/${art}/${part}-${frame}`;

/** The images a rig needs that aren't there, for a warning. */
export const missingParts = (art: string, def: RigDef, exists: (key: string) => boolean): string[] =>
  RIG_PARTS.filter((part) => def[part])
    .flatMap((part) => RIG_FRAMES[part].flatMap((frame) => {
      const key = partKey(art, part, frame);
      return SHAPED_PARTS.includes(part) ? [key, `${key}_n`] : [key];
    }))
    .filter((key) => !exists(key));
