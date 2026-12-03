import type { Condition } from './conditions';
import { requiredStars } from './constellation';
import { MAX_RANK, SOCIAL_STATS } from './socialStats';
import { REWARD_FUNCTIONS, REWARD_KINDS, type Effect, type RewardKind, type SchoolData } from './school';
import { FX } from '../data/fx';
import { LIGHTING } from '../data/lighting';

/**
 * Checks what TypeScript can't in the school's data: every ID it mentions
 * (students, locations, stars, hangouts, items, stories, moods, FX) exists,
 * numbers make sense, and anything with a scene gives its rewards in the
 * scene's ink, as its `gives` says. Returns one line per problem. Boot throws
 * if there are any. `stories` are the ink sources by story key;
 * `imageKeys` are the images that exist (`backgrounds/forest`), for backgrounds and foregrounds;
 * `songKeys` the songs in audio/music, for scene music (unchecked if left out).
 */
export const checkSchoolData = (
  data: SchoolData,
  stories: Readonly<Record<string, string>>,
  imageKeys: readonly string[],
  songKeys?: readonly string[],
): string[] => {
  const problems: string[] = [];
  /** A scene's own song: only with a scene, and it must exist. */
  const music = (where: string, scene: string | undefined, song: string | undefined) => {
    if (song === undefined) return;
    if (!scene) problems.push(`${where}: "music" is for a scene's song, and this has no scene`);
    else if (songKeys && !songKeys.includes(song)) problems.push(`${where}: no song "${song}" in audio/music`);
  };
  for (const [kind, song] of Object.entries(data.music ?? {})) {
    if (songKeys && !songKeys.includes(song)) problems.push(`music for ${kind} scenes: no song "${song}" in audio/music`);
  }
  const exists = (where: string, what: string, id: string, table: Record<string, unknown>) => {
    if (!(id in table)) problems.push(`${where}: no ${what} "${id}"`);
  };
  const story = (where: string, key: string) => {
    if (!(key in stories)) problems.push(`${where}: no story "${key}" (add scripts/stories/${key}.ink)`);
  };
  /**
   * A star lit with a student shows its rank-up in its scene (`rank_up`);
   * nothing else does, auto stars included, since no star lights with them.
   */
  const rankUp = (where: string, scene: string | undefined, student: string | null) => {
    const source = scene === undefined ? undefined : stories[scene];
    if (source === undefined) return;
    const called = rankUpCalls(source);
    if (student && !called.includes(student)) problems.push(`${where}: ${scene}.ink must show its rank-up: call rank_up("${student}")`);
    for (const who of called) {
      if (who !== student) problems.push(`${where}: ${scene}.ink calls rank_up("${who}"), but only a star lit with ${who} shows a rank-up`);
    }
  };

  /**
   * Rewards (bond, gold, stats) go in the scene's ink when there is one, and
   * `gives` lists them: no reward effects in the data, and every reward the
   * ink gives listed, and the other way round.
   */
  const rewards = (where: string, scene: string | undefined, gives: readonly RewardKind[] | undefined, list: readonly Effect[] | undefined) => {
    if (!scene) {
      if (gives?.length) problems.push(`${where}: "gives" is for rewards a scene gives in ink, and this has no scene`);
      return;
    }
    for (const effect of list ?? []) {
      if ((REWARD_KINDS as readonly string[]).includes(effect.kind)) {
        const kind = effect.kind as RewardKind;
        problems.push(`${where}: a ${kind} reward goes in its scene: call ${REWARD_FUNCTIONS[kind]} in ${scene}.ink and list "${kind}" in gives`);
      }
    }
    const source = stories[scene];
    if (source === undefined) return;
    const called = rewardCalls(source);
    for (const kind of gives ?? []) {
      if (!called.includes(kind)) problems.push(`${where}: gives ${kind}, but ${scene}.ink never calls ${REWARD_FUNCTIONS[kind]}`);
    }
    for (const kind of called) {
      if (!gives?.includes(kind)) problems.push(`${where}: ${scene}.ink calls ${REWARD_FUNCTIONS[kind]}; list "${kind}" in gives`);
    }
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

  const effects = (where: string, list: readonly Effect[] | undefined, student: boolean): void => {
    for (const effect of list ?? []) {
      const studentRef = (named?: string) => {
        if (named) exists(where, 'student', named, data.students);
        else if (!student) problems.push(`${where}: "${effect.kind}" effect needs a student; none is involved here`);
      };
      switch (effect.kind) {
        case 'stat':
          if (!(SOCIAL_STATS as readonly string[]).includes(effect.stat)) problems.push(`${where}: no social stat "${effect.stat}"`);
          break;
        case 'disposition':
        case 'history':
        case 'bond':
          studentRef(effect.student);
          break;
        case 'intel':
          if (effect.ofStudent) studentRef();
          break;
        case 'item':
          exists(where, 'item', effect.item, data.items);
          break;
        case 'loseSlots':
          if (effect.count < 1) problems.push(`${where}: loseSlots count must be at least 1`);
          break;
      }
    }
  };


  for (const [id, location] of Object.entries(data.locations)) {
    condition(`location "${id}"`, location.open, false);
    if (!imageKeys.includes(`backgrounds/${location.background}`)) {
      problems.push(`location "${id}": no background "${location.background}" (put it in src/assets/images/backgrounds/)`);
    }
    if (location.foreground) {
      const key = location.foreground;
      if (!imageKeys.includes(`foregrounds/${key}`) && !imageKeys.includes(key)) {
        problems.push(`location "${id}": no foreground "${key}" (in images/foregrounds/, or any image key)`);
      }
    }
    if (location.lighting) {
      exists(`location "${id}"`, 'mood', location.lighting.mood, LIGHTING);
      location.lighting.fx?.forEach((fx) => exists(`location "${id}"`, 'FX', fx, FX));
    }
  }

  for (const [id, location] of Object.entries(data.locations)) {
    // every place on the map is picked from it, and asks "Go here?" with its description
    if (location.map && !location.description?.trim()) problems.push(`location "${id}": is on the map, so it needs a description`);
    if (location.map?.some((n) => n < 0 || n > 1)) problems.push(`location "${id}": map spot must be fractions from 0 to 1`);
  }

  for (const [id, item] of Object.entries(data.items)) {
    if (item.price < 0) problems.push(`item "${id}": price can't be negative`);
  }

  for (const [id, activity] of Object.entries(data.activities)) {
    const where = `activity "${id}"`;
    exists(where, 'location', activity.location, data.locations);
    condition(where, activity.when, false);
    effects(where, activity.effects, false);
    if (activity.scene) story(where, activity.scene);
    else if (!activity.free) problems.push(`${where}: uses the day, so it needs a scene (only free activities, like the shop, have none)`);
    rewards(where, activity.scene, activity.gives, activity.effects);
    rankUp(where, activity.scene, null);
    music(where, activity.scene, activity.music);
  }

  for (const [id, student] of Object.entries(data.students)) {
    exists(`student "${id}"`, 'location', student.location, data.locations);
    condition(`student "${id}" available`, student.available, true);
    // the plain hangout: a repeatable story that, like every hangout, gives bond
    if (!student.hangout.trim()) problems.push(`student "${id}": needs a hangout story`);
    else {
      story(`student "${id}" hangout`, student.hangout);
      const source = stories[student.hangout];
      if (source !== undefined && !rewardCalls(source).includes('bond')) {
        problems.push(`student "${id}" hangout: ${student.hangout}.ink must give bond (add_bond)`);
      }
      rankUp(`student "${id}" hangout`, student.hangout, null);
    }
    if (!student.greeting.trim()) problems.push(`student "${id}": needs a greeting`);
    for (const item of [...student.gifts.loved, ...student.gifts.hated]) {
      exists(`student "${id}" gifts`, 'item', item, data.items);
    }
  }

  for (const [id, star] of Object.entries(data.stars)) {
    const where = `star "${id}"`;
    exists(where, 'student', star.student, data.students);
    if (star.bond !== undefined && star.bond < 0) problems.push(`${where}: bond can't be negative`);
    if (star.auto && star.bond !== undefined) problems.push(`${where}: auto stars don't play on hangouts, so they can't need bond`);
    condition(where, star.when, true);
    effects(where, star.effects, true);
    story(where, star.scene);
    rewards(where, star.scene, star.gives, star.effects);
    rankUp(where, star.scene, star.auto ? null : star.student);
    music(where, star.scene, star.music);
  }

  for (const [id, hangout] of Object.entries(data.hangouts)) {
    const where = `hangout "${id}"`;
    exists(where, 'student', hangout.student, data.students);
    condition(where, hangout.when, true);
    effects(where, hangout.effects, true);
    story(where, hangout.scene);
    rewards(where, hangout.scene, hangout.gives, hangout.effects);
    rankUp(where, hangout.scene, null);
    music(where, hangout.scene, hangout.music);
    // hanging out is how bond is earned
    if (!hangout.gives?.includes('bond')) problems.push(`${where}: every hangout gives bond (add_bond in its scene, "bond" in gives)`);
    if (hangout.weight !== undefined && hangout.weight <= 0) problems.push(`${where}: weight must be > 0`);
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

  for (const [id, event] of Object.entries(data.events)) {
    const where = `event "${id}"`;
    condition(where, event.when, false);
    effects(where, event.effects, false);
    story(where, event.scene);
    rewards(where, event.scene, event.gives, event.effects);
    rankUp(where, event.scene, null);
    music(where, event.scene, event.music);
    if (event.weight !== undefined && event.weight <= 0) problems.push(`${where}: weight must be > 0`);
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
