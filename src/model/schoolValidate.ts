import type { Condition } from './conditions';
import { requiredStars } from './constellation';
import { MAX_RANK, SOCIAL_STATS } from './socialStats';
import { REWARD_FUNCTIONS, REWARD_KINDS, type RewardKind, type SchoolData, type SceneDef } from './school';
import { FX } from '../data/fx';
import { LIGHTING } from '../data/lighting';

/**
 * Checks what TypeScript can't in the school's data: every ID it mentions
 * (students, locations, stars, hangouts, items, stories, moods, FX) exists,
 * numbers make sense, and the stories do what their place in the data needs:
 * every plain hangout gives bond, every hangout that lights a star shows its
 * rank-up, and nothing else does. Returns one line per problem. Boot throws
 * if there are any. `stories` are the ink sources by story key;
 * `imageKeys` are the images that exist (`backgrounds/forest`), for backgrounds and foregrounds;
 * `songKeys` the songs in audio/music, for scene music (unchecked if left out);
 * `soundKeys` the sounds in audio/sfx, for places' ambience (unchecked if left out).
 */
export const checkSchoolData = (
  data: SchoolData,
  stories: Readonly<Record<string, string>>,
  imageKeys: readonly string[],
  songKeys?: readonly string[],
  soundKeys?: readonly string[],
): string[] => {
  const problems: string[] = [];
  for (const [kind, song] of Object.entries(data.music ?? {})) {
    if (songKeys && !songKeys.includes(song)) problems.push(`music for ${kind} scenes: no song "${song}" in audio/music`);
  }
  const exists = (where: string, what: string, id: string, table: Record<string, unknown>) => {
    if (!(id in table)) problems.push(`${where}: no ${what} "${id}"`);
  };
  const story = (where: string, key: string) => {
    if (!key.trim()) problems.push(`${where}: needs a story`);
    else if (!(key in stories)) problems.push(`${where}: no story "${key}" (add scripts/stories/${key}.ink)`);
  };
  /**
   * A scene: its story exists, its song does, and it shows a rank-up only if
   * it's a hangout that lights a star with `rankUp`, then always.
   */
  const scene = (where: string, def: SceneDef, rankUp: string | null) => {
    story(where, def.scene);
    if (def.music !== undefined && songKeys && !songKeys.includes(def.music)) problems.push(`${where}: no song "${def.music}" in audio/music`);
    const source = stories[def.scene];
    if (source === undefined) return;
    const called = rankUpCalls(source);
    if (rankUp && !called.includes(rankUp)) problems.push(`${where}: ${def.scene}.ink must show its rank-up: call rank_up("${rankUp}")`);
    for (const who of called) {
      if (who !== rankUp) problems.push(`${where}: ${def.scene}.ink calls rank_up("${who}"), but only a hangout that lights a star with ${who} shows a rank-up`);
    }
  };
  /** Stars that something lights, to check each is lit by exactly one scene. */
  const litBy = new Map<string, string[]>();
  const lights = (where: string, star: string | undefined) => {
    if (star === undefined) return;
    exists(where, 'star', star, data.stars);
    litBy.set(star, [...(litBy.get(star) ?? []), where]);
  };

  /** `student` is whether a student is involved, for conditions that leave theirs out. */
  const condition = (where: string, c: Condition | undefined, student: boolean): void => {
    if (!c) return;
    const studentRef = (named?: string) => {
      if (named) exists(where, 'student', named, data.students);
      else if (!student) problems.push(`${where}: "${c.kind}" condition needs a student; none is involved here`);
    };
    switch (c.kind) {
      case 'rank':
        if (!(SOCIAL_STATS as readonly string[]).includes(c.stat)) problems.push(`${where}: no social stat "${c.stat}"`);
        if (c.atLeast < 1 || c.atLeast > MAX_RANK) problems.push(`${where}: rank must be 1-${MAX_RANK}`);
        break;
      case 'band':
        studentRef(c.student);
        if (!c.atLeast && !c.atMost) problems.push(`${where}: band condition needs atLeast or atMost`);
        break;
      case 'history':
        studentRef(c.student);
        break;
      case 'intel':
        if (c.ofStudent) studentRef();
        break;
      case 'star':
        exists(where, 'star', c.star, data.stars);
        break;
      case 'at':
        exists(where, 'location', c.location, data.locations);
        break;
      case 'all':
        c.all.forEach((inner) => condition(where, inner, student));
        break;
      case 'any':
        c.any.forEach((inner) => condition(where, inner, student));
        break;
      case 'not':
        condition(where, c.not, student);
        break;
    }
  };

  for (const [id, location] of Object.entries(data.locations)) {
    const where = `location "${id}"`;
    condition(where, location.open, false);
    if (!imageKeys.includes(`backgrounds/${location.background}`)) {
      problems.push(`${where}: no background "${location.background}" (put it in src/assets/images/backgrounds/)`);
    }
    if (location.foreground) {
      const key = location.foreground;
      if (!imageKeys.includes(`foregrounds/${key}`) && !imageKeys.includes(key)) {
        problems.push(`${where}: no foreground "${key}" (in images/foregrounds/, or any image key)`);
      }
    }
    if (location.lighting) {
      exists(where, 'mood', location.lighting.mood, LIGHTING);
      location.lighting.fx?.forEach((fx) => exists(where, 'FX', fx, FX));
    }
    for (const { sound, volume } of location.ambience ?? []) {
      if (soundKeys && !soundKeys.includes(sound)) problems.push(`${where}: no sound "${sound}" in audio/sfx for its ambience`);
      if (volume < 0 || volume > 1) problems.push(`${where}: ambience volume must be 0-1`);
    }
    // every place on the map is picked from it, and its description story asks "Go here?"
    if (location.map) {
      if (location.description === undefined) problems.push(`${where}: is on the map, so it needs a description story`);
      else story(`${where} description`, location.description);
    }
    if (location.map?.some((n) => n < 0 || n > 1)) problems.push(`${where}: map spot must be fractions from 0 to 1`);
  }

  for (const [id, item] of Object.entries(data.items)) {
    if (item.price < 0) problems.push(`item "${id}": price can't be negative`);
  }

  for (const [id, activity] of Object.entries(data.activities)) {
    const where = `activity "${id}"`;
    exists(where, 'location', activity.location, data.locations);
    condition(where, activity.when, false);
    scene(where, activity, null);
  }

  for (const [id, student] of Object.entries(data.students)) {
    const where = `student "${id}"`;
    exists(where, 'location', student.location, data.locations);
    condition(`${where} available`, student.available, true);
    story(`${where} greeting`, student.greeting);
    // the hangout they fall back on, so hanging out always plays something
    if (!Object.values(data.hangouts).some((h) => h.student === id && h.repeats && !h.star)) {
      problems.push(`${where}: needs a hangout that repeats, for when the others are used up`);
    }
    for (const item of [...student.gifts.loved, ...student.gifts.hated]) {
      exists(`${where} gifts`, 'item', item, data.items);
    }
  }

  for (const [id, hangout] of Object.entries(data.hangouts)) {
    const where = `hangout "${id}"`;
    exists(where, 'student', hangout.student, data.students);
    condition(where, hangout.when, true);
    lights(where, hangout.star);
    const star = hangout.star ? data.stars[hangout.star] : undefined;
    scene(where, hangout, star ? hangout.student : null);
    if (hangout.weight !== undefined && hangout.weight <= 0) problems.push(`${where}: weight must be > 0`);
    if (hangout.star) {
      if (star && star.student !== hangout.student) problems.push(`${where}: lights ${hangout.star}, a star with ${star.student}, not ${hangout.student}`);
      if (hangout.repeats || hangout.weight !== undefined) problems.push(`${where}: plays when its star is ready, so it can't repeat or have a weight`);
    } else {
      // hanging out is how bond is earned
      const source = stories[hangout.scene];
      if (source !== undefined && !rewardCalls(source).includes('bond')) problems.push(`${where}: ${hangout.scene}.ink must give bond (add_bond)`);
    }
  }

  for (const [id, event] of Object.entries(data.events)) {
    const where = `event "${id}"`;
    condition(where, event.when, false);
    lights(where, event.star);
    scene(where, event, null);
    if (event.weight !== undefined && event.weight <= 0) problems.push(`${where}: weight must be > 0`);
    if (event.star && (event.always || event.weight !== undefined)) problems.push(`${where}: lights a star, so it happens as soon as it can: no always or weight`);
    if (event.star && data.stars[event.star]?.bond !== undefined) problems.push(`${where}: lights ${event.star} on its own, so that star can't need bond`);
  }

  for (const [id, star] of Object.entries(data.stars)) {
    const where = `star "${id}"`;
    exists(where, 'student', star.student, data.students);
    if (star.bond !== undefined && star.bond < 0) problems.push(`${where}: bond can't be negative`);
    condition(where, star.when, true);
    const scenes = litBy.get(id) ?? [];
    if (scenes.length === 0) problems.push(`${where}: nothing lights it (a hangout or an event with star: "${id}")`);
    if (scenes.length > 1) problems.push(`${where}: lit by more than one scene (${scenes.join(', ')})`);
  }

  // a star can't need itself, directly or through other stars, or it could never light
  const needs = (star: string) => requiredStars(data.stars[star]?.when).filter((id) => id in data.stars);
  for (const start of Object.keys(data.stars)) {
    const stack = [...needs(start)];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const star = stack.pop()!;
      if (star === start) {
        problems.push(`star "${start}": needs itself (through the stars it needs), so it can never light`);
        break;
      }
      if (seen.has(star)) continue;
      seen.add(star);
      stack.push(...needs(star));
    }
  }

  story('the Friday briefing', data.briefing);
  for (const [why, key] of Object.entries(data.lostDays)) story(`a day lost (${why})`, key);

  // items stories give or take must exist
  for (const [key, source] of Object.entries(stories)) {
    for (const item of itemCalls(source)) exists(`${key}.ink`, 'item', item, data.items);
  }

  return problems;
};

/** An ink story without its comments. */
const inkCode = (source: string): string => source.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

/** The rewards an ink story gives: the reward functions it calls, ignoring comments. */
export const rewardCalls = (source: string): RewardKind[] => {
  const code = inkCode(source);
  return REWARD_KINDS.filter((kind) => new RegExp(`\\b${REWARD_FUNCTIONS[kind]}\\s*\\(`).test(code));
};

/** The students an ink story shows a rank-up for: `rank_up("knight")`, ignoring comments. */
export const rankUpCalls = (source: string): string[] =>
  [...new Set([...inkCode(source).matchAll(/\brank_up\s*\(\s*"([^"]*)"/g)].map((m) => m[1]))];

/** The items an ink story gives or takes: `add_item("sweet-bun", 1)`, ignoring comments. */
export const itemCalls = (source: string): string[] =>
  [...new Set([...inkCode(source).matchAll(/\badd_item\s*\(\s*"([^"]*)"/g)].map((m) => m[1]))];
