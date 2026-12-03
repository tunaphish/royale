import type { LocationDef } from '../../model/school';
import { when } from '../../model/conditions';

/**
 * Places on campus. Open in every slot unless `open` says otherwise. Each
 * one on the campus map has a `map` spot and a `description` story
 * (`place-<id>`) that says what it is and asks "Go here?". Placeholder
 * backgrounds. Lighting is daytime (school slots are mornings and
 * afternoons). Scenes there open on the place with `#place <id>`, which sets
 * its background, foreground, lighting and ambience from here (AUTHORING.md).
 */
/** The player's own room: where old saves (v3) put the player. Every slot now starts on the campus map. */
export const HOME_LOCATION = 'room';

export const LOCATIONS: Record<string, LocationDef> = {
  // the player's own room
  room: { name: 'Your room', description: 'place-room', map: [0.24, 0.8], background: 'indoor-dorm', lighting: { mood: 'dim', fx: ['soft-light'] } },
  // sun through tall windows, dust in the air
  classroom: { name: 'Classroom', description: 'place-classroom', map: [0.3, 0.3], background: 'classroom', lighting: { mood: 'dim', fx: ['god-rays'] }, foreground: 'layers/desks' },
  // a yard under the trees
  training: {
    name: 'Training grounds',
    description: 'place-training',
    map: [0.75, 0.22],
    background: 'forest',
    foreground: 'layers/forest-foreground',
    lighting: { mood: 'forest-day', fx: ['dappled-light'] },
  },
  // deep stacks, read by candle
  library: { name: 'Library', description: 'place-library', map: [0.22, 0.62], background: 'library', lighting: { mood: 'dim', fx: ['candlelight'] } },
  // warm, from the kitchen fires
  cafeteria: { name: 'Cafeteria', description: 'place-cafeteria', map: [0.55, 0.52], background: 'cafeteria', lighting: { mood: 'dim', fx: ['warm-light'] }, foreground: 'layers/foliage', ambience: [{ sound: 'crowd', volume: 0.3 }] },
  // a weekend afternoon, the sun low behind whoever you meet
  town: { name: 'Town', description: 'place-town', map: [0.82, 0.78], background: 'pikrepo', open: when.weekend(), lighting: { mood: 'dim', fx: ['god-rays-behind'] }, ambience: [{ sound: 'crowd', volume: 0.3 }] },
  // a quiet room, soft light from the window
  dorm: { name: 'Dorm', description: 'place-dorm', map: [0.45, 0.82], background: 'dorm', lighting: { mood: 'dim', fx: ['soft-light'] } },
};
