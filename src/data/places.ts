/** How a place looks on the stage, for `#place` and `StoryPlayer.showPlace`. */
export type PlaceLook = {
  /** A file in images/backgrounds/, as `#bg` takes it. */
  background: string;
  /** A mood from data/lighting.ts. */
  mood?: string;
  /** Light FX from data/fx.ts that play while the place is shown. */
  fx?: string[];
  /** An image over the place, as `#foreground` takes it. */
  foreground?: string;
  /** Sounds that loop while the place is shown. */
  ambience?: { sound: string; volume: number }[];
};

/**
 * Places stories open on with `#place <id>`, which sets the background,
 * foreground, lighting and ambience from here (AUTHORING.md). The duel week
 * plays each part of the week at one (`WEEK_PLACES`). Placeholder backgrounds.
 */
export const PLACES: Record<string, PlaceLook> = {
  // the player's own room
  room: { background: 'indoor-dorm', mood: 'dim', fx: ['soft-light'] },
  // sun through tall windows, dust in the air
  classroom: { background: 'classroom', mood: 'dim', fx: ['god-rays'], foreground: 'layers/desks' },
  // a yard under the trees
  training: { background: 'forest', foreground: 'layers/forest-foreground', mood: 'forest-day', fx: ['dappled-light'] },
  // deep stacks, read by candle
  library: { background: 'library', mood: 'dim', fx: ['candlelight'] },
  // warm, from the kitchen fires
  cafeteria: { background: 'cafeteria', mood: 'dim', fx: ['warm-light'], foreground: 'layers/foliage', ambience: [{ sound: 'crowd', volume: 0.3 }] },
  // a weekend afternoon, the sun low behind whoever you meet
  town: { background: 'pikrepo', mood: 'dim', fx: ['god-rays-behind', 'dusk-glow'], ambience: [{ sound: 'crowd', volume: 0.3 }] },
  // a quiet room, soft light from the window
  dorm: { background: 'dorm', mood: 'dim', fx: ['soft-light'] },
};
