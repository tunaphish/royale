import type { LocationDef } from '../../model/school';
import { when } from '../../model/conditions';

/**
 * Places on campus. Open in every slot unless `open` says otherwise. Each
 * one on the campus map has a `map` spot and a `description` for "Go here?".
 * Placeholder backgrounds. Lighting is daytime (school slots are mornings and
 * afternoons). Scenes there light themselves in ink, the same way (AUTHORING.md).
 */
/** The player's own room: where old saves (v3) put the player. Every slot now starts on the campus map. */
export const HOME_LOCATION = 'room';

export const LOCATIONS: Record<string, LocationDef> = {
  // the player's own room
  room: { name: 'Your room', description: 'Your own four walls, and a bed you never spend enough time in. A place to be alone.', map: [0.24, 0.8], background: 'indoor-dorm', lighting: { mood: 'dim', fx: ['soft-light'] } },
  // sun through tall windows, dust in the air
  classroom: { name: 'Classroom', description: 'Rows of desks and a professor who never stops talking. A place to learn.', map: [0.3, 0.3], background: 'classroom', lighting: { mood: 'dim', fx: ['god-rays'] }, foreground: 'layers/desks', },
  // a yard under the trees
  training: {
    name: 'Training grounds',
    description: 'A yard under the trees, ringed with practice dummies. A place to get tougher.',
    map: [0.75, 0.22],
    background: 'forest',
    foreground: 'layers/forest-foreground',
    lighting: { mood: 'forest-day', fx: ['dappled-light'] },
  },
  // deep stacks, read by candle
  library: { name: 'Library', description: 'Deep stacks, read by candle. A place to study, and to dig up secrets.', map: [0.22, 0.62], background: 'library', lighting: { mood: 'dim', fx: ['candlelight'] } },
  // warm, from the kitchen fires
  cafeteria: { name: 'Cafeteria', description: 'Loud, warm and always busy. A place to be seen.', map: [0.55, 0.52], background: 'cafeteria', lighting: { mood: 'dim', fx: ['warm-light'] }, foreground: 'layers/foliage' },
  // a weekend afternoon, the sun low behind whoever you meet
  town: { name: 'Town', description: 'Market stalls past the school gates, open on weekends. A place to earn some gold.', map: [0.82, 0.78], background: 'pikrepo', open: when.weekend(), lighting: { mood: 'dim', fx: ['god-rays-behind'] } },
  // a quiet room, soft light from the window
  dorm: { name: 'Dorm', description: 'Quiet halls, and a broom closet that is never quite empty. A place to unwind.', map: [0.45, 0.82], background: 'dorm', lighting: { mood: 'dim', fx: ['soft-light'] } },
};
