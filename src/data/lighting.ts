import type { LightingMood } from '../fx/types';

/**
 * Moods: the darkness of a scene, keyed by ID. A mood is the color where no
 * light reaches and how lighting is stepped; it has no lights of its own. Every
 * light (a fire, the moon, a lamp, a spell) is an FX in `data/fx.ts`.
 *
 * Set with `#light <mood> [fade ms]` in ink, or `this.fx.setMood(id, { fade })`.
 * `flat` shows art exactly as drawn and is every scene's default.
 *
 * The doc comment above each mood is its description in the writers' guide
 * (`npm run docs` copies them into docs/living/AUTHORING.md), so write it
 * for writers: where you'd use the mood.
 */
export const LIGHTING: Record<string, LightingMood> = {
  /** No lighting: art exactly as drawn. Every story starts here. */
  flat: { ambient: '#ffffff', bands: 0, bandSoftness: 0 },
  /** Daytime under trees: green shade, brightened by sunlight FX like `dappled-light`. */
  'forest-day': { ambient: '#7c8a68', bands: 3, bandSoftness: 0.1 },
  /** A dim room, an overcast day: everything readable, nothing bright. */
  dim: { ambient: '#5a5868', bands: 3, bandSoftness: 0.15 },
  /** A fight: everything in deep shadow, in hard steps, so one light carves out a face. Every battle uses it. */
  duel: { ambient: '#2c2833', bands: 3, bandSoftness: 0.05 },
  /** Almost no light at all: shapes in the dark. How a fight opens, before the enemy's technique lights it. */
  unlit: { ambient: '#15121a', bands: 3, bandSoftness: 0.05 },
  /** Nothing at all: black, for words on their own between two pictures. Stop the lights too (`#fx stop`). */
  black: { ambient: '#000000', bands: 3, bandSoftness: 0.05 },
  /** Rain or a storm by day: grey-blue and gloomy. Pairs with `rain`. */
  rainy: { ambient: '#4b5566', bands: 3, bandSoftness: 0.1 },
  /** Snow by day: cold, pale blue-grey. Pairs with `snow`. */
  snowy: { ambient: '#8a94a8', bands: 3, bandSoftness: 0.15 },
  /** Indoors at night, lit by fire or candles: warm, deep shadows. */
  firelit: { ambient: '#321a1c', bands: 3, bandSoftness: 0 },
  /** Outdoors at night: cool blue. Add the moon, a campfire, street lights. */
  night: { ambient: '#1c2238', bands: 3, bandSoftness: 0.05 },
  /** Almost black: for scenes lit only by effects (a lamp, a spell, a single fire). */
  'pitch-dark': { ambient: '#1b161f', bands: 3, bandSoftness: 0 },
  /** A purple city night under signs and screens. */
  'city-night': { ambient: '#2a1f36', bands: 2, bandSoftness: 0 },
};
