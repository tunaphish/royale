/**
 * Eyes that glow, for art with a `glow` in `data/rigs.ts`: a ring of light on
 * each iris, open at the top, and a faint glow close around it. Nothing else changes: not the
 * rest of the face, the scene or its lights.
 */
export const EYE_GLOW = {
  /** How long they take to light up fully and to go out, in ms. */
  inMs: 90,
  outMs: 70,
  /** They waver by this share, this often. */
  pulse: { share: 0.12, ms: 900 },
} as const;

/** In a fight, they glow while the enemy channels a cast: from this as it starts to full as it lands. */
export const CAST_GLOW_FROM = 0.85;
