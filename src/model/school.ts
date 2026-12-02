import { slotsToLose } from './calendar';
import { SCHOOL_TEXT } from '../data/school/text';
import { check, studentIntel, type Condition, type ConditionState } from './conditions';
import { dispositionBand, type DispositionBand } from './disposition';
import { pickWeighted } from './random';
import { rankOf, type SocialStat } from './socialStats';

// #region Definitions
// The shapes of the school's content in src/data/. Plain data, never changed at runtime.

/**
 * What an activity, star or event does when it's done. `student` left out
 * means the one involved. `line` is what the box says as it shows, in place
 * of a number (the reward's animation shows that): narration, or a speaker
 * line like ink's (`thief: I won't forget this.`). Left out, a stock line
 * (`narrateChange` in `model/schoolText.ts`).
 */
export type Effect = EffectLine & (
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

/** What the box says for an effect, instead of its numbers. */
export type EffectLine = { line?: string };

/**
 * Rewards, the effects that show with an animation (`Rewards`): bond, gold
 * and social stats. Anything with a scene gives these in ink, with the
 * function here, so the line after it says why; it lists them in `gives`, and
 * `checkSchoolData` checks the two agree. Without a scene they're effects.
 */
export const REWARD_FUNCTIONS = { bond: 'add_bond', gold: 'add_gold', stat: 'add_stat' } as const;
export type RewardKind = keyof typeof REWARD_FUNCTIONS;
export const REWARD_KINDS = Object.keys(REWARD_FUNCTIONS) as RewardKind[];

/** What a scene gives in ink (see `REWARD_FUNCTIONS`), and its other effects, applied after it. */
type SceneOutcome = {
  /** Rewards its scene gives in ink. Only with a scene. */
  gives?: RewardKind[];
  /** Applied after the scene ends, or straight away without one. With a scene, never a reward kind. */
  effects?: Effect[];
  /**
   * The song its scene starts with, in place of the default for its kind
   * (`SchoolData.music`): a key in audio/music. Only with a scene; a `#music`
   * in the story replaces it.
   */
  music?: string;
};

export type LocationDef = {
  name: string;
  /** Shown on the stage while the player is there: a file in images/backgrounds/, named as in `#bg`. */
  background: string;
  /**
   * The place's lighting while the player is there, and under the scenes that
   * play there: a mood from data/lighting.ts and light FX from data/fx.ts,
   * as `#light` and `#fx` would set them. Flat, with no FX, if left out.
   */
  lighting?: LocationLighting;
  /**
   * An image over the place that frames the character (trees, a doorway), as
   * `#foreground` takes it: a file in images/foregrounds/ or any image key
   * (`layers/forest-foreground`). None, if left out.
   */
  foreground?: string;
  /** When it's open. Always, if left out. */
  open?: Condition;
};

export type LocationLighting = { mood: string; fx?: string[] };

/** Something the player does alone at a location (study, train, a job). Students are hung out with instead. */
export type ActivityDef = SceneOutcome & {
  name: string;
  location: string;
  when?: Condition;
  /** An ink story to play. Effects apply after it ends. */
  scene?: string;
  /** Doesn't use up the slot (buying something in a shop). */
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
  /** What they say when the player goes up to them, before anything plays ("Oh, hey. Want to hang out?"). */
  greeting: string;
  /** When they're there (a day off). Always, if left out; never while their location is closed. */
  available?: Condition;
  /** What a hangout comes to once they have no hangout story left to play: a line for the results. */
  hangout: string;
  gifts: { loved: string[]; hated: string[] };
};

/**
 * One of a student's hangout scenes, played when the player hangs out with
 * them and no star is ready. Each plays once; its choices can change
 * disposition and bond through ink, and its effects apply after it ends.
 */
export type HangoutDef = SceneOutcome & {
  student: string;
  scene: string;
  when?: Condition;
  /** Odds against the student's other hangouts that could play. 1 if left out. */
  weight?: number;
};

/** A constellation star: an authored scene with a student, unlocked by conditions. */
export type StarDef = SceneOutcome & {
  student: string;
  name: string;
  /** Shown while the star is dim, so the constellation doubles as the quest tracker. */
  hint: string;
  when?: Condition;
  /**
   * Bond points it needs on top of `when`, earned by hanging out. Lighting a
   * star that has one (0 included) resets the student's bond to 0, like a
   * Persona rank-up. Left out, bond doesn't matter (royale stars).
   */
  bond?: number;
  scene: string;
  /** Plays by itself at the start of a slot once its conditions hold, like an event. Otherwise it plays on the next hangout. */
  auto?: boolean;
};

/** Something that can happen at the start of a day. */
export type EventDef = SceneOutcome & {
  /** Shown over what it changed, after its scene. */
  name: string;
  scene: string;
  when?: Condition;
  /** Odds against other events that could happen that day. 1 if left out. */
  weight?: number;
  /** Can happen again after it's happened once. */
  repeats?: boolean;
  /**
   * Happens whenever a day starts and its conditions hold, ahead of any
   * random event: for scripted beats like the opening.
   */
  always?: boolean;
};

export type SchoolData = {
  items: Record<string, ItemDef>;
  locations: Record<string, LocationDef>;
  /** The location every day starts at (the player's room). */
  home: string;
  activities: Record<string, ActivityDef>;
  students: Record<string, StudentDef>;
  hangouts: Record<string, HangoutDef>;
  stars: Record<string, StarDef>;
  events: Record<string, EventDef>;
  /**
   * The song each kind of scene starts with, in the black before it opens,
   * unless the scene names its own (`music`). Keys in audio/music. Scenes of
   * a kind left out start silent.
   */
  music?: Partial<Record<PlayedScene['kind'], string>>;
};
// #endregion

// #region Where everyone is

export const openLocations = (data: SchoolData, state: ConditionState): string[] =>
  Object.keys(data.locations).filter((id) => check(data.locations[id].open, { state, location: id }));

/** Where the player is, kept if it's still a place that's open; home otherwise (a reload after the place closed). */
export const checkedPlace = (data: SchoolData, state: ConditionState, place: string): string =>
  place in data.locations && openLocations(data, state).includes(place) ? place : data.home;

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
 * Going up to a student, before anything plays: they greet the player, then
 * the box says what's coming. `star`: the star that will play (the bond is
 * about to deepen). `refused`: why they won't hang out (no star is ready, and
 * they don't like the player enough); the slot isn't used. Neither: a hangout
 * ("your bond won't deepen yet").
 */
export type Meeting = { student: string; star?: string; refused?: 'cold' | 'hostile' };

export type StarStatus = 'lit' | 'ready' | 'dim';

export const starStatus = (data: SchoolData, starId: string, state: ConditionState): StarStatus => {
  if (state.hasStar(starId)) return 'lit';
  const star = data.stars[starId];
  const bonded = star.bond === undefined || state.bond(star.student) >= star.bond;
  return bonded && check(star.when, { state, student: star.student }) ? 'ready' : 'dim';
};

/** The star the next hangout with a student plays, if one is ready. Never an `auto` star. */
export const readyStarOf = (data: SchoolData, student: string, state: ConditionState): string | undefined =>
  Object.keys(data.stars).find((id) => data.stars[id].student === student && !data.stars[id].auto && starStatus(data, id, state) === 'ready');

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

/** The first `auto` star ready to play, if any. */
export const readyAutoStar = (data: SchoolData, state: ConditionState): string | undefined =>
  Object.keys(data.stars).find((id) => data.stars[id].auto && starStatus(data, id, state) === 'ready');

/** Bond the plain hangout (no story) gives. Hangout stories give theirs in ink, with `add_bond`. */
export const BOND_PER_HANGOUT = 1;

/** The plain hangout's bond: one more when the student is Warm or better. */
export const hangoutBond = (disposition: number): number => {
  const band = dispositionBand(disposition);
  return BOND_PER_HANGOUT + (band === 'warm' || band === 'close' ? 1 : 0);
};

/** The flag that marks a hangout as played. */
export const hangoutFlag = (hangoutId: string): string => `hangout:${hangoutId}`;

/** The student's hangouts that could play now: unplayed, with their conditions met. */
export const possibleHangouts = (data: SchoolData, student: string, state: ConditionState): string[] =>
  Object.keys(data.hangouts).filter((id) => {
    const hangout = data.hangouts[id];
    return hangout.student === student && !state.flag(hangoutFlag(id)) && check(hangout.when, { state, student });
  });

/**
 * What hanging out with a student plays: their ready star, else an unplayed
 * hangout picked by `roll` (in [0, 1), from the save's seed so a reload picks
 * the same), else the plain hangout with no story.
 */
export const pickHangout = (data: SchoolData, student: string, state: ConditionState, roll: number): PlayedScene => {
  const star = readyStarOf(data, student, state);
  if (star) return { kind: 'star', star };
  const hangout = pickWeighted(possibleHangouts(data, student, state), (id) => data.hangouts[id].weight ?? 1, roll);
  return hangout ? { kind: 'hangout', student, hangout } : { kind: 'hangout', student };
};
// #endregion

// #region Events

/** How likely any event is at the start of a day, if some could happen. */
export const DAY_EVENT_CHANCE = 0.4;

/** The flag that marks an event as having happened. */
export const eventFlag = (eventId: string): string => `event:${eventId}`;

/** Events that could happen now: their conditions hold, and they haven't happened unless they repeat. */
export const possibleEvents = (data: SchoolData, state: ConditionState): string[] =>
  Object.keys(data.events).filter((id) => {
    const event = data.events[id];
    return (event.repeats || !state.flag(eventFlag(id))) && check(event.when, { state });
  });

/** The first `always` event that could happen now: scripted beats, which don't need a roll. */
export const scriptedEvent = (data: SchoolData, state: ConditionState): string | undefined =>
  possibleEvents(data, state).find((id) => data.events[id].always);

/**
 * The event that happens at the start of a day, or undefined for none: a
 * scripted (`always`) event if one can happen, else maybe a random one.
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
  const random = possibleEvents(data, state).filter((id) => !data.events[id].always);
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
  loseSlots(times: number[]): void;
  lightStar(star: string): void;
  addHistory(student: string, event: string): void;
  addBond(student: string, amount: number): void;
  resetBond(student: string): void;
}

/** What an effect did, for the beats after a scene; `line` is the effect's own. */
export type Change = EffectLine & (
  | { kind: 'stat'; stat: SocialStat; points: number; rankBefore: number; rankAfter: number }
  | { kind: 'disposition'; student: string; amount: number; bandBefore: DispositionBand; bandAfter: DispositionBand }
  | { kind: 'gold'; amount: number }
  | { kind: 'item'; item: string; amount: number }
  | { kind: 'intel'; intel: string }
  | { kind: 'loseSlots'; times: number[] }
  | { kind: 'star'; star: string }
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
    const before = changes.length;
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
    // the effect's own line goes with what it did
    if (effect.line && changes.length > before) changes[changes.length - 1] = { ...changes[changes.length - 1], line: effect.line };
  }
  return changes;
};

/** A gift's effect on a student: loved +2, hated -2, anything else +1. */
export const giftEffect = (student: StudentDef, item: string): number =>
  student.gifts.loved.includes(item) ? 2 : student.gifts.hated.includes(item) ? -2 : 1;

/** Gives a student one of an item the player has: it's used up and moves their disposition. */
export const giveGift = (data: SchoolData, state: EffectState & { items(item: string): number }, student: string, item: string): Change[] => {
  if (state.items(item) < 1) return [];
  const amount = giftEffect(data.students[student], item);
  // the student's reaction, in their voice
  const reaction = amount > 1 ? SCHOOL_TEXT.gift.loved : amount < 0 ? SCHOOL_TEXT.gift.hated : SCHOOL_TEXT.gift.liked;
  return applyEffects(state, [
    { kind: 'item', item, amount: -1 },
    { kind: 'disposition', amount, line: `${student}: ${reaction}` },
  ], student);
};
// #endregion

// #region Scenes

/** A scene the School scene sent the player to, so it can finish it when the story ends. */
export type PlayedScene =
  | { kind: 'star'; star: string }
  | { kind: 'activity'; activity: string }
  /** Hanging out with a student: one of their hangout scenes, or none (the plain hangout). */
  | { kind: 'hangout'; student: string; hangout?: string }
  | { kind: 'event'; event: string };

/** The story a played scene runs, if any. */
export const sceneStory = (data: SchoolData, played: PlayedScene): string | undefined => {
  switch (played.kind) {
    case 'star':
      return data.stars[played.star].scene;
    case 'activity':
      return data.activities[played.activity].scene;
    case 'hangout':
      return played.hangout ? data.hangouts[played.hangout].scene : undefined;
    case 'event':
      return data.events[played.event].scene;
  }
};

/** The song a played scene's story starts with: its own `music`, else its kind's default. */
export const sceneMusic = (data: SchoolData, played: PlayedScene): string | undefined => {
  const own = (() => {
    switch (played.kind) {
      case 'star':
        return data.stars[played.star].music;
      case 'activity':
        return data.activities[played.activity].music;
      case 'hangout':
        return played.hangout ? data.hangouts[played.hangout].music : undefined;
      case 'event':
        return data.events[played.event].music;
    }
  })();
  return own ?? data.music?.[played.kind];
};

/**
 * Whether playing it uses up the slot. Activities, hangouts and the stars
 * they play do; events and `auto` stars happen on their own and don't.
 */
export const usesSlot = (data: SchoolData, played: PlayedScene): boolean =>
  played.kind === 'activity' || played.kind === 'hangout' || (played.kind === 'star' && !data.stars[played.star].auto);

/**
 * What finishing a scene does: lights its star (resetting bond if it needed
 * some), marks its event or hangout as played, then applies its effects.
 * The plain hangout adds its bond; a hangout story gives its own in ink.
 * Returns what changed, star first.
 */
export const finishScene = (data: SchoolData, state: EffectState, played: PlayedScene): Change[] => {
  switch (played.kind) {
    case 'star': {
      const star = data.stars[played.star];
      state.lightStar(played.star);
      if (star.bond !== undefined) state.resetBond(star.student);
      return [{ kind: 'star', star: played.star }, ...applyEffects(state, star.effects ?? [], star.student)];
    }
    case 'activity':
      return applyEffects(state, data.activities[played.activity].effects ?? []);
    case 'hangout': {
      const { student, hangout } = played;
      if (!hangout) return applyEffects(state, [{ kind: 'bond', amount: hangoutBond(state.disposition(student)) }], student);
      state.setFlag(hangoutFlag(hangout), true);
      return applyEffects(state, data.hangouts[hangout].effects ?? [], student);
    }
    case 'event':
      state.setFlag(eventFlag(played.event), true);
      return applyEffects(state, data.events[played.event].effects ?? []);
  }
};
// #endregion
