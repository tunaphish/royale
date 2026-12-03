import type { RoyaleData } from './types';

/** What the royale's data points at, from elsewhere in the game. */
export type RoyaleRefs = {
  /** Story keys (`assets/scripts/stories`). */
  stories: string[];
  /** Fight keys in `data/battle.ts`'s `ENEMIES`. */
  enemies: string[];
  /** Character keys in `data/characters.ts`. */
  characters: string[];
};

/** Problems with the royale's data, as readable lines. Boot fails on any. */
export const checkRoyaleData = (data: RoyaleData, refs: RoyaleRefs): string[] => {
  const problems: string[] = [];
  const { tuning } = data;
  for (const [id, fauna] of Object.entries(data.fauna)) {
    if (!refs.enemies.includes(fauna.enemy)) problems.push(`fauna "${id}": no enemy "${fauna.enemy}" in data/battle.ts`);
  }
  for (const [id, event] of Object.entries(data.events)) {
    if (!refs.stories.includes(event.story)) problems.push(`event "${id}": no story "${event.story}"`);
  }
  for (const [student, encounter] of Object.entries(data.encounters)) {
    if (!refs.characters.includes(student)) problems.push(`encounters: "${student}" isn't a character`);
    for (const story of [encounter.talk, encounter.tent]) {
      if (story && !refs.stories.includes(story)) problems.push(`encounters "${student}": no story "${story}"`);
    }
  }
  for (const student of data.students) {
    if (!refs.characters.includes(student)) problems.push(`students: "${student}" isn't a character`);
  }
  if (tuning.placementElo.length !== data.students.length + 1) {
    problems.push(`tuning: placementElo has ${tuning.placementElo.length} places for ${data.students.length + 1} in the royale`);
  }
  if (tuning.rows < 3) problems.push('tuning: needs at least 3 rows');
  if (tuning.perRow[0] < 1 || tuning.perRow[1] < tuning.perRow[0]) problems.push('tuning: perRow must be [min, max] with min at least 1');
  if (tuning.restSites < 1 || tuning.restSites > tuning.rows - 2) problems.push('tuning: restSites must be 1 to rows - 2');
  if (Object.keys(data.relics).length === 0) problems.push('relics: none');
  if (Object.keys(data.rewards).length === 0) problems.push('rewards: none');
  return problems;
};
