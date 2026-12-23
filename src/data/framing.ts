/**
 * Where a character's face is in their art, so every close-up stands the same
 * way: the same head size, the face at the same spot, in dialogue and in a
 * fight, whatever size the art was drawn at. In the art's own pixels.
 */
export type Framing = {
  /** The middle of the face, just below the eyes. */
  face: { x: number; y: number };
  /** The crown of the head (loose strands, buns and ornaments not counted) and the chin, from the top. */
  crown: number;
  chin: number;
};

/**
 * Close-ups, by image in `images/characters/` (`rena-test`). Art that isn't
 * here is placed by its size instead (`BLEED` in `stage/Stage.ts`).
 *
 * The art has to run past the stage's bottom at this size, or its cut edge
 * shows through the message box: for a 573px head, art about 1660px tall.
 */
export const FRAMING: Record<string, Framing> = {
  'rena-test': { face: { x: 535, y: 495 }, crown: 75, chin: 648 },
  'rena-test-2': { face: { x: 508, y: 468 }, crown: 117, chin: 602 },
};
