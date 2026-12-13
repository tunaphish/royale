import { reachable } from './arena';
import { THREADS, WINGS, type RoyaleData } from './types';

/** What the royale's data points at, from elsewhere in the game. */
export type RoyaleRefs = {
  /** Story sources (`assets/scripts/stories`), by key: scanned for `learn(...)` and `set_thread(...)`. */
  stories: Record<string, string>;
  /** Fight keys in `data/battle.ts`'s `ENEMIES`. */
  enemies: string[];
  /** Character keys in `data/characters.ts`. */
  characters: string[];
  /** Image keys, moods and FX, for places' looks. Unchecked if left out. */
  images?: string[];
  moods?: string[];
  fx?: string[];
};

/** Arguments of every call to an ink function in a story's source, as written in quotes: `learn("drain")` gives `drain`. */
const callArgs = (source: string, fn: string, arg: number): string[] => {
  const found: string[] = [];
  const pattern = new RegExp(`\\b${fn}\\(([^)]*)\\)`, 'g');
  for (const match of source.matchAll(pattern)) {
    const value = match[1].split(',')[arg]?.trim();
    if (value?.startsWith('"') && value.endsWith('"')) found.push(value.slice(1, -1));
  }
  return found;
};

/** Problems with the royale's data, as readable lines. Boot fails on any. */
export const checkRoyaleData = (data: RoyaleData, refs: RoyaleRefs): string[] => {
  const problems: string[] = [];
  const { tuning, arena, storylets } = data;
  const sources = Object.values(refs.stories);
  const learned = new Set(sources.flatMap((source) => callArgs(source, 'learn', 0)));
  const threadsOpened = new Set(sources.flatMap((source) => callArgs(source, 'set_thread', 1)).filter(Boolean));
  const places = Object.keys(arena.places);

  for (const [id, fauna] of Object.entries(data.fauna)) {
    if (!refs.enemies.includes(fauna.enemy)) problems.push(`fauna "${id}": no enemy "${fauna.enemy}" in data/battle.ts`);
  }
  for (const student of data.students) {
    if (!refs.characters.includes(student)) problems.push(`students: "${student}" isn't a character`);
  }
  if (tuning.placementElo.length !== data.students.length + 1) {
    problems.push(`tuning: placementElo has ${tuning.placementElo.length} places for ${data.students.length + 1} in the royale`);
  }
  if (tuning.standing.length !== WINGS.length) problems.push(`tuning: standing needs one count per bell (${WINGS.length})`);
  if (tuning.standing.some((count, i) => count < 1 || count > data.students.length || (i > 0 && count > tuning.standing[i - 1]))) {
    problems.push('tuning: standing must count down, from at most the number of students to at least 1');
  }

  // the arena
  for (const wing of WINGS) {
    if (!places.some((p) => arena.places[p].wing === wing)) problems.push(`arena: no place in the ${wing} wing`);
  }
  for (const [id, place] of Object.entries(arena.places)) {
    if (place.map.some((v) => v < 0 || v > 1)) problems.push(`arena "${id}": map spot must be fractions from 0 to 1`);
    const { look } = place;
    if (refs.images && !refs.images.includes(`backgrounds/${look.background}`)) problems.push(`arena "${id}": no background "${look.background}"`);
    if (refs.images && look.foreground && !refs.images.includes(look.foreground) && !refs.images.includes(`foregrounds/${look.foreground}`)) {
      problems.push(`arena "${id}": no foreground "${look.foreground}"`);
    }
    if (refs.moods && look.mood && !refs.moods.includes(look.mood)) problems.push(`arena "${id}": no mood "${look.mood}"`);
    for (const fx of look.fx ?? []) if (refs.fx && !refs.fx.includes(fx)) problems.push(`arena "${id}": no FX "${fx}"`);
    const exits = arena.passages.filter((p) => !p.secret && p.between.includes(id)).length;
    if (exits < 2 || exits > 4) problems.push(`arena "${id}": has ${exits} exits; every place needs 2 to 4`);
  }
  const ids = new Set<string>();
  for (const passage of arena.passages) {
    if (ids.has(passage.id)) problems.push(`arena: two passages called "${passage.id}"`);
    ids.add(passage.id);
    for (const p of passage.between) if (!(p in arena.places)) problems.push(`passage "${passage.id}": no place "${p}"`);
    if (passage.secret && !learned.has(passage.secret)) problems.push(`passage "${passage.id}": no story learns "${passage.secret}"`);
  }
  if (places.length > 0 && reachable(arena, places[0]).size !== places.length) problems.push('arena: not every place can be reached without secret passages');

  // storylets
  for (const [what, key] of Object.entries(data.stories)) {
    if (!(key in refs.stories)) problems.push(`stories.${what}: no story "${key}"`);
  }
  const finals = Object.keys(storylets).filter((id) => storylets[id].kind === 'final');
  if (finals.length !== 1 || finals[0] !== 'final') problems.push('storylets: there must be exactly one final storylet, called "final"');
  const arrivals = Object.keys(storylets).filter((id) => storylets[id].kind === 'arrival');
  if (arrivals.length > 1) problems.push(`storylets: at most one arrival storylet (${arrivals.join(', ')})`);
  const situations = Object.keys(storylets).filter((id) => storylets[id].kind === 'situation');
  if (situations.length < tuning.situations) problems.push(`storylets: ${situations.length} situations, but tuning deals ${tuning.situations}`);
  for (const [id, def] of Object.entries(storylets)) {
    if (!(def.story in refs.stories)) problems.push(`storylet "${id}": no story "${def.story}"`);
    if (def.enters && !/^[ \t]*#\s*enter\s+them\b/m.test(refs.stories[def.story] ?? '')) problems.push(`storylet "${id}": "enters", but its story never has "#enter them"`);
    if (id.includes(':')) problems.push(`storylet "${id}": IDs can't have ":"`);
    for (const p of def.places ?? []) if (!(p in arena.places)) problems.push(`storylet "${id}": no place "${p}"`);
    if (def.kind === 'signature' && !def.places?.length) problems.push(`storylet "${id}": a signature storylet needs its place`);
    if (def.kind === 'payoff') {
      if (!def.thread || !(THREADS as readonly string[]).includes(def.thread)) problems.push(`storylet "${id}": a payoff needs a thread`);
      else if (!threadsOpened.has(def.thread)) problems.push(`storylet "${id}": no story opens a "${def.thread}" thread`);
    }
    if (def.knows && !learned.has(def.knows)) problems.push(`storylet "${id}": no story learns "${def.knows}"`);
  }
  for (const thread of threadsOpened) {
    if (!(THREADS as readonly string[]).includes(thread)) problems.push(`a story opens "${thread}", which isn't a thread (${THREADS.join(', ')})`);
  }
  if (Object.keys(data.relics).length === 0) problems.push('relics: none');
  if (Object.keys(data.rewards).length === 0) problems.push('rewards: none');
  return problems;
};
