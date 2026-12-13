import { slotsToLose } from './calendar';
import { SCHOOL_TEXT } from '../data/school/text';
import { check, studentIntel, type Condition, type ConditionState } from './conditions';
import { dispositionBand, type DispositionBand } from './disposition';
import { pickWeighted } from './random';
import { rankOf, type SocialStat } from './socialStats';

// #region Definitions
// The shapes of the school's content in src/data/. Plain data, never changed at runtime.

/**
 * A change to the game's state. Scenes make them from ink (`inkBindings.ts`
 * binds each ink function to one); gifts make them in code. `student` left
 * out means the one involved.
 */
export type Effect = (
  | { kind: 'stat'; stat: SocialStat; points: number }
  | { kind: 'disposition'; student?: string; amount: number }
  | { kind: 'gold'; amount: number }
  /** Adds (or with a negative amount, takes away) items, like gifts. */
  | { kind: 'item'; item: string; amount: number }
  | { kind: 'flag'; flag: string; value?: boolean }
  /** Learns something about Friday's match. With `ofStudent`, about the student involved: `deck` becomes `deck:rena`. */
  | { kind: 'intel'; intel: string; ofStudent?: boolean }
  /** Takes away the next `count` slots this week (an injury, a detention). */
  | { kind: 'loseSlots'; count: number }
  /** Records something that happened between the player and a student (`humiliated`), as a royale would. */
  | { kind: 'history'; student?: string; event: string }
  /** Points toward the student's next star (see `StarDef.bond`). */
  | { kind: 'bond'; student?: string; amount: number }
);

/** A line for a change in a speaker's voice (`thief: Thanks.`): a gift's reaction (gifts are paused). */
export type ChangeLine = { line?: string };

/**
 * Rewards, the changes that show with an animation (`Rewards`): bond, gold
 * and social stats, given in ink with the function here, so the line after
 * it says why.
 */
export const REWARD_FUNCTIONS = { bond: 'add_bond', gold: 'add_gold', stat: 'add_stat' } as const;
export type RewardKind = keyof typeof REWARD_FUNCTIONS;
export const REWARD_KINDS = Object.keys(REWARD_FUNCTIONS) as RewardKind[];

/**
 * What every scene is: an ink story, when it can play, and the song it starts
 * with. Everything a scene does happens in its ink (rewards, disposition,
 * intel, history, lost days, items); the data only says when and where.
 */
export type SceneDef = {
  /** The ink story it plays: a key in scripts/stories/. */
  scene: string;
  /** When it can play. Always, if left out. */
  when?: Condition;
  /**
   * The song its scene starts with, in place of the default for its kind
   * (`SchoolData.music`): a key in audio/music. A `#music` in the story replaces it.
   */
  music?: string;
};

/** How a scene is picked among others like it (hangouts with a student, the day's events). */
export type PickedScene = {
  /** Odds against the others that could play. 1 if left out. */
  weight?: number;
  /** Can play again after it's played once. */
  repeats?: boolean;
};

export type LocationDef = {
  name: string;
  /**
   * The story the campus map plays when it moves here: the place in a line or
   * two, then "Go here?" (`-> ask_to_go_here`). Every place on the map needs one.
   */
  description?: string;
  /** Where it is on the campus map, as fractions of the map ([0.5, 0.5] is the middle). Left out, it isn't on the map. */
  map?: [number, number];
  /** Shown on the stage while the player is there: a file in images/backgrounds/, named as in `#bg`. */
  background: string;
  /**
   * The place's lighting while the player is there, and in scenes that open
   * with `#place`: a mood from data/lighting.ts and light FX from data/fx.ts,
   * as `#light` and `#fx` would set them. Flat, with no FX, if left out.
   */
  lighting?: LocationLighting;
  /**
   * An image over the place that frames the character (trees, a doorway), as
   * `#foreground` takes it: a file in images/foregrounds/ or any image key
   * (`layers/forest-foreground`). None, if left out.
   */
  foreground?: string;
  /** Sounds that loop under scenes that open with `#place`, as `#ambience` plays them (volume 0-1). */
  ambience?: { sound: string; volume: number }[];
  /** When it's open. Always, if left out. */
  open?: Condition;
};

export type LocationLighting = { mood: string; fx?: string[] };

/** Something the player does alone at a location (study, train, a job). Students are hung out with instead. */
export type ActivityDef = SceneDef & {
  name: string;
  location: string;
  /** Doesn't use up the slot (buying something in a shop): its scene plays, and the player is back at the place. */
  free?: boolean;
};

/** Something the player can carry and give: gifts. */
export type ItemDef = {
  name: string;
  /** Gold to buy one. */
  price: number;
};

/** A student's place in the school sim. Their name and voice are in `data/characters.ts`, under the same key. */
export type StudentDef = {
  /** Where they always are, usually a place they look after: hang out with them there. */
  location: string;
  /** What they're doing there, after their name: "Rena is here, {role}." */
  role?: string;
  /**
   * The story going up to them plays: their greeting, then "Hang out?"
   * (`-> ask_to_hang_out`), or why they won't (`will_hang_out` says which).
   */
  greeting: string;
  /** When they're there (a day off). Always, if left out; never while their location is closed. */
  available?: Condition;
  gifts: { loved: string[]; hated: string[] };
};

/**
 * Time with a student. A hangout that lights a `star` plays as soon as the
 * star is ready (its scene shows the rank-up, `rank_up`). Otherwise a hangout
 * plays once, picked among the student's others; one that `repeats` plays
 * when none is left (every student has one). Each gives its bond in ink.
 */
export type HangoutDef = SceneDef & PickedScene & {
  student: string;
  /** The constellation star it lights when it ends: it plays once that star is ready. */
  star?: string;
};

/**
 * A constellation star: a step with a student, unlocked by conditions. The
 * scene that lights it is a hangout with its `star`, or an event (a star that
 * happens on its own, like a grudge).
 */
export type StarDef = {
  student: string;
  name: string;
  /** Shown while the star is dim, so the constellation doubles as the quest tracker. */
  hint: string;
  when?: Condition;
  /**
   * Bond points it needs on top of `when`, earned by hanging out. Lighting a
   * star that has one (0 included) resets the student's bond to 0, like a
   * Persona rank-up. Left out, bond doesn't matter (stars events light).
   */
  bond?: number;
};

/** Something that can happen at the start of a day. Events happen once unless they `repeat`. */
export type EventDef = SceneDef & PickedScene & {
  /**
   * Happens whenever a day starts and its conditions hold, ahead of any
   * random event: for scripted beats like the opening.
   */
  always?: boolean;
  /** The constellation star it lights when it ends: it happens as soon as the star is ready, without a roll. */
  star?: string;
};

/** The kinds of scene, for their default songs: hangouts and events that light a star are `star` scenes. */
export type SceneKind = 'activity' | 'hangout' | 'event' | 'star';

export type SchoolData = {
  items: Record<string, ItemDef>;
  locations: Record<string, LocationDef>;
  activities: Record<string, ActivityDef>;
  students: Record<string, StudentDef>;
  hangouts: Record<string, HangoutDef>;
  stars: Record<string, StarDef>;
  events: Record<string, EventDef>;
  /** The story Thursday night plays: what the player knows about Friday, then off to the royale. */
  briefing: string;
  /**
   * The story a lost slot plays, by why it was lost (`injury` from the royale,
   * `away` from `lose_days`). Every lost day plays its card and then this story,
   * one by one; a reason without one plays `away`'s.
   */
  lostDays: { away: string } & Record<string, string>;
  /**
   * The song each kind of scene starts with, in the black before it opens,
   * unless the scene names its own (`music`). Keys in audio/music. Scenes of
   * a kind left out start silent.
   */
  music?: Partial<Record<SceneKind, string>>;
};
// #endregion

// #region Where everyone is

export const openLocations = (data: SchoolData, state: ConditionState): string[] =>
  Object.keys(data.locations).filter((id) => check(data.locations[id].open, { state, location: id }));

/** Where the player is when they aren't at a place: on the campus map, where every slot starts. */
export const ON_MAP = '';

/** Where the player is, kept if it's still a place that's open; the map otherwise (a reload after the place closed). */
export const checkedPlace = (data: SchoolData, state: ConditionState, place: string): string =>
  place in data.locations && openLocations(data, state).includes(place) ? place : ON_MAP;

/** Whether a student is at their location now: it's open, and it isn't their day off. */
export const studentAround = (data: SchoolData, student: string, state: ConditionState): boolean => {
  const { location, available } = data.students[student];
  return check(data.locations[location]?.open, { state, location }) && check(available, { state, location, student });
};

/** The students at a location now. */
export const studentsAt = (data: SchoolData, location: string, state: ConditionState): string[] =>
  Object.keys(data.students).filter((id) => data.students[id].location === location && studentAround(data, id, state));
// #endregion

// #region What the player can do

/**
 * What can be picked at a location: an activity, or going up to a student
 * who's there. Nothing here says whether a star is ready: the player finds
 * out from the meeting (`meetingFor`), like in Persona.
 */
export type SchoolOption =
  | { kind: 'activity'; activity: string }
  | { kind: 'hangout'; student: string };

/**
 * Going up to a student, before anything plays: what their greeting story
 * comes to. `star`: the star hanging out will light. `refused`: why they
 * won't hang out (no star is ready, and they don't like the player enough);
 * the slot isn't used. Neither: a hangout. Ink reads it with `will_hang_out`.
 */
export type Meeting = { student: string; star?: string; refused?: 'cold' | 'hostile' };

export type StarStatus = 'lit' | 'ready' | 'dim';

export const starStatus = (data: SchoolData, starId: string, state: ConditionState): StarStatus => {
  if (state.hasStar(starId)) return 'lit';
  const star = data.stars[starId];
  const bonded = star.bond === undefined || state.bond(star.student) >= star.bond;
  return bonded && check(star.when, { state, student: star.student }) ? 'ready' : 'dim';
};

/** The hangout that lights a star, if any. */
const starHangout = (data: SchoolData, star: string): string | undefined =>
  Object.keys(data.hangouts).find((id) => data.hangouts[id].star === star);

/** The star the next hangout with a student lights, if one is ready: one a hangout of theirs lights, never one an event does. */
export const readyStarOf = (data: SchoolData, student: string, state: ConditionState): string | undefined =>
  Object.keys(data.stars).find((id) => {
    const hangout = starHangout(data, id);
    return (
      hangout !== undefined &&
      data.stars[id].student === student &&
      starStatus(data, id, state) === 'ready' &&
      check(data.hangouts[hangout].when, { state, student })
    );
  });

/**
 * The bond the student's next star needs: the smallest among their unlit
 * stars with a `bond`, preferring those whose `when` already holds.
 * Undefined when none is left.
 */
export const nextBond = (data: SchoolData, student: string, state: ConditionState): number | undefined => {
  const unlit = Object.keys(data.stars).filter((id) => {
    const star = data.stars[id];
    return star.student === student && star.bond !== undefined && !state.hasStar(id);
  });
  const open = unlit.filter((id) => check(data.stars[id].when, { state, student }));
  const bonds = (open.length > 0 ? open : unlit).map((id) => data.stars[id].bond!);
  return bonds.length > 0 ? Math.min(...bonds) : undefined;
};

/** Why a student won't hang out: Hostile students avoid the player, Cold ones aren't in the mood. */
export const hangoutRefusal = (state: ConditionState, student: string): 'cold' | 'hostile' | undefined => {
  const band = dispositionBand(state.disposition(student));
  return band === 'hostile' || band === 'cold' ? band : undefined;
};

/** What the player can do at a location this slot: go up to each student here, then the activities. */
export const optionsAt = (data: SchoolData, location: string, state: ConditionState): SchoolOption[] => {
  const options: SchoolOption[] = studentsAt(data, location, state).map((student) => ({ kind: 'hangout', student }));
  for (const [id, activity] of Object.entries(data.activities)) {
    if (activity.location === location && check(activity.when, { state, location })) {
      options.push({ kind: 'activity', activity: id });
    }
  }
  return options;
};

/**
 * What going up to a student comes to: their ready star, else a refusal if
 * they're Cold or Hostile, else a hangout. A ready star plays even with a
 * student who'd refuse a plain hangout; its own `when` decides.
 */
export const meetingFor = (data: SchoolData, student: string, state: ConditionState): Meeting => {
  const star = readyStarOf(data, student, state);
  if (star) return { student, star };
  const refused = hangoutRefusal(state, student);
  return refused ? { student, refused } : { student };
};

/** The flag that marks a hangout as played. */
export const hangoutFlag = (hangoutId: string): string => `hangout:${hangoutId}`;

/**
 * The student's hangouts that could play now, without a star: unplayed ones
 * with their conditions met, or if none is left, the ones that repeat.
 */
export const possibleHangouts = (data: SchoolData, student: string, state: ConditionState): string[] => {
  const theirs = Object.keys(data.hangouts).filter((id) => {
    const hangout = data.hangouts[id];
    return hangout.student === student && !hangout.star && check(hangout.when, { state, student });
  });
  const fresh = theirs.filter((id) => !data.hangouts[id].repeats && !state.flag(hangoutFlag(id)));
  return fresh.length > 0 ? fresh : theirs.filter((id) => data.hangouts[id].repeats);
};

/**
 * What hanging out with a student plays: the hangout that lights their ready
 * star, else one picked by `roll` (in [0, 1), from the save's seed so a reload
 * picks the same) from `possibleHangouts`. Undefined only if they have none
 * (`checkSchoolData` makes sure every student has one that repeats).
 */
export const pickHangout = (data: SchoolData, student: string, state: ConditionState, roll: number): PlayedScene | undefined => {
  const star = readyStarOf(data, student, state);
  const hangout = star
    ? starHangout(data, star)
    : pickWeighted(possibleHangouts(data, student, state), (id) => data.hangouts[id].weight ?? 1, roll);
  return hangout ? { kind: 'hangout', hangout } : undefined;
};
// #endregion

// #region Events

/** How likely any event is at the start of a day, if some could happen. */
export const DAY_EVENT_CHANCE = 0.4;

/** The flag that marks an event as having happened. */
export const eventFlag = (eventId: string): string => `event:${eventId}`;

/**
 * Events that could happen now: their conditions hold, they haven't happened
 * unless they repeat, and the star they light (if any) is ready.
 */
export const possibleEvents = (data: SchoolData, state: ConditionState): string[] =>
  Object.keys(data.events).filter((id) => {
    const event = data.events[id];
    if (event.star && starStatus(data, event.star, state) !== 'ready') return false;
    return (event.repeats || !state.flag(eventFlag(id))) && check(event.when, { state });
  });

/** Events that happen as soon as they can, without a roll: `always` ones and ones that light a star. */
const isScripted = (event: EventDef): boolean => Boolean(event.always || event.star);

/** The first scripted event that could happen now (`always`, or lighting a star). */
export const scriptedEvent = (data: SchoolData, state: ConditionState): string | undefined =>
  possibleEvents(data, state).find((id) => isScripted(data.events[id]));

/** The first event that lights a star and could happen now: these happen even mid-day, right after another scene. */
export const starEvent = (data: SchoolData, state: ConditionState): string | undefined =>
  possibleEvents(data, state).find((id) => data.events[id].star);

/**
 * The event that happens at the start of a day, or undefined for none: a
 * scripted event (`always`, or lighting a star) if one can happen, else maybe a random one.
 * `rolls` are two rolls in [0, 1): whether anything happens, then which.
 */
export const pickDayEvent = (
  data: SchoolData,
  state: ConditionState,
  rolls: [number, number],
  chance = DAY_EVENT_CHANCE,
): string | undefined => {
  const scripted = scriptedEvent(data, state);
  if (scripted) return scripted;
  if (rolls[0] >= chance) return undefined;
  const random = possibleEvents(data, state).filter((id) => !isScripted(data.events[id]));
  return pickWeighted(random, (id) => data.events[id].weight ?? 1, rolls[1]);
};
// #endregion

// #region Effects

/** What effects change. `GameState` has all of it. */
export interface EffectState extends ConditionState {
  readonly calendar: { readonly time: number; readonly lostSlots: readonly number[] };
  addStat(name: string, amount: number): void;
  addDisposition(student: string, amount: number): void;
  addGold(amount: number): void;
  addItem(item: string, amount: number): void;
  setFlag(name: string, value: boolean): void;
  learnIntel(intel: string): void;
  loseSlots(times: number[], why?: string): void;
  lightStar(star: string): void;
  addHistory(student: string, event: string): void;
  addBond(student: string, amount: number): void;
  resetBond(student: string): void;
}

/** What an effect did. */
export type Change = ChangeLine & (
  | { kind: 'stat'; stat: SocialStat; points: number; rankBefore: number; rankAfter: number }
  | { kind: 'disposition'; student: string; amount: number; bandBefore: DispositionBand; bandAfter: DispositionBand }
  | { kind: 'gold'; amount: number }
  | { kind: 'item'; item: string; amount: number }
  | { kind: 'intel'; intel: string }
  | { kind: 'loseSlots'; times: number[] }
  | { kind: 'history'; student: string; event: string }
  | { kind: 'bond'; student: string; amount: number }
);

/**
 * Applies effects to the game state and says what changed. Flags change
 * silently. Effects about a student that name nobody, with no `student` given,
 * are skipped with a warning.
 */
export const applyEffects = (state: EffectState, effects: readonly Effect[], student?: string): Change[] => {
  const changes: Change[] = [];
  const studentOf = (named?: string) => {
    const resolved = named ?? student;
    if (!resolved) console.warn('[school] an effect needs a student, but none is involved');
    return resolved;
  };

  for (const effect of effects) {
    switch (effect.kind) {
      case 'stat': {
        const rankBefore = rankOf(state.stat(effect.stat));
        state.addStat(effect.stat, effect.points);
        changes.push({ ...effect, rankBefore, rankAfter: rankOf(state.stat(effect.stat)) });
        break;
      }
      case 'disposition': {
        const who = studentOf(effect.student);
        if (!who) break;
        const bandBefore = dispositionBand(state.disposition(who));
        state.addDisposition(who, effect.amount);
        changes.push({ kind: 'disposition', student: who, amount: effect.amount, bandBefore, bandAfter: dispositionBand(state.disposition(who)) });
        break;
      }
      case 'gold':
        state.addGold(effect.amount);
        changes.push(effect);
        break;
      case 'item':
        state.addItem(effect.item, effect.amount);
        changes.push(effect);
        break;
      case 'flag':
        state.setFlag(effect.flag, effect.value ?? true);
        break;
      case 'intel': {
        let intel = effect.intel;
        if (effect.ofStudent) {
          const who = studentOf();
          if (!who) break;
          intel = studentIntel(effect.intel, who);
        }
        if (state.knowsIntel(intel)) break;
        state.learnIntel(intel);
        changes.push({ kind: 'intel', intel });
        break;
      }
      case 'history': {
        const who = studentOf(effect.student);
        if (!who) break;
        state.addHistory(who, effect.event);
        changes.push({ kind: 'history', student: who, event: effect.event });
        break;
      }
      case 'bond': {
        const who = studentOf(effect.student);
        if (!who) break;
        state.addBond(who, effect.amount);
        changes.push({ kind: 'bond', student: who, amount: effect.amount });
        break;
      }
      case 'loseSlots': {
        const times = slotsToLose(state.calendar.time, effect.count, state.calendar.lostSlots);
        if (times.length === 0) break;
        state.loseSlots(times);
        changes.push({ kind: 'loseSlots', times });
        break;
      }
    }
  }
  return changes;
};

/** A gift's effect on a student: loved +2, hated -2, anything else +1. */
export const giftEffect = (student: StudentDef, item: string): number =>
  student.gifts.loved.includes(item) ? 2 : student.gifts.hated.includes(item) ? -2 : 1;

/** Gives a student one of an item the player has: it's used up and moves their disposition. Paused: nothing offers gifts for now. */
export const giveGift = (data: SchoolData, state: EffectState & { items(item: string): number }, student: string, item: string): Change[] => {
  if (state.items(item) < 1) return [];
  const amount = giftEffect(data.students[student], item);
  // the student's reaction, in their voice
  const reaction = amount > 1 ? SCHOOL_TEXT.gift.loved : amount < 0 ? SCHOOL_TEXT.gift.hated : SCHOOL_TEXT.gift.liked;
  const changes = applyEffects(state, [
    { kind: 'item', item, amount: -1 },
    { kind: 'disposition', amount },
  ], student);
  return changes.map((change) => (change.kind === 'disposition' ? { ...change, line: `${student}: ${reaction}` } : change));
};
// #endregion

// #region Scenes

/** A scene the School scene sent the player to, so it can finish it when the story ends. */
export type PlayedScene =
  | { kind: 'activity'; activity: string }
  | { kind: 'hangout'; hangout: string }
  | { kind: 'event'; event: string };

/** A played scene's definition. */
export const sceneOf = (data: SchoolData, played: PlayedScene): SceneDef => {
  switch (played.kind) {
    case 'activity':
      return data.activities[played.activity];
    case 'hangout':
      return data.hangouts[played.hangout];
    case 'event':
      return data.events[played.event];
  }
};

/** The star a played scene lights when it ends, if any. */
export const sceneStar = (data: SchoolData, played: PlayedScene): string | undefined =>
  played.kind === 'hangout' ? data.hangouts[played.hangout].star : played.kind === 'event' ? data.events[played.event].star : undefined;

/** The student a scene is with: a hangout's. Events and activities have nobody on stage to start with. */
export const sceneStudent = (data: SchoolData, played: PlayedScene): string | undefined =>
  played.kind === 'hangout' ? data.hangouts[played.hangout].student : undefined;

/** The song a played scene's story starts with: its own `music`, else its kind's default (`star` for one that lights a star). */
export const sceneMusic = (data: SchoolData, played: PlayedScene): string | undefined =>
  sceneOf(data, played).music ?? data.music?.[sceneStar(data, played) ? 'star' : played.kind];

/** Whether playing it uses up the slot: hangouts and activities that aren't `free`. Events happen on their own. */
export const usesSlot = (data: SchoolData, played: PlayedScene): boolean =>
  played.kind === 'hangout' || (played.kind === 'activity' && !data.activities[played.activity].free);

/**
 * What finishing a scene does, after its ink did the rest: marks its hangout
 * or event as played, and lights the star it lights (resetting bond if the
 * star needed some).
 */
export const finishScene = (data: SchoolData, state: EffectState, played: PlayedScene): void => {
  if (played.kind === 'hangout') state.setFlag(hangoutFlag(played.hangout), true);
  if (played.kind === 'event') state.setFlag(eventFlag(played.event), true);
  const star = sceneStar(data, played);
  if (!star) return;
  state.lightStar(star);
  if (data.stars[star].bond !== undefined) state.resetBond(data.stars[star].student);
};
// #endregion
