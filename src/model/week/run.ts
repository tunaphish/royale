import { seededRoll } from '../random';
import { generateWeek, rollActivity } from './generate';
import type {
  Activity, PotionDef, RelicEffect, RewardItem, Session, ShopItem, WeekData, WeekEvent, WeekFight, WeekFightOutcome, WeekRun,
} from './types';

/**
 * The duel week's rules, without Phaser (`docs/features/004-duel-week.md`). They change
 * the run in place and return what happened (`WeekEvent[]`) for the scene to
 * show; `nextStep` says what comes next. Every roll is `seededRoll` on the
 * run's seed, so a reload rolls the same.
 */

/** What the scene does next. */
export type WeekStep =
  | 'story' // a story is waiting (Sunday's, an event)
  | 'boon' // Sunday: pick a boon
  | 'pick' // between sessions: join one
  | 'enter' // on to the next slot: the joined session's, or a dead slot
  | 'fight' // a fight is waiting
  | 'reward' // after a won fight: pick a technique
  | 'shop' // at a shop
  | 'rest' // Saturday morning's infirmary
  | 'duel' // Saturday afternoon
  | 'over'; // won or lost

const roll = (run: WeekRun, ...keys: (string | number)[]): number => seededRoll(run.seed, ...keys);

const pickOne = <T>(items: readonly T[], r: number): T | undefined => items[Math.floor(r * items.length)];

/** Some of a list, in a seeded order. */
const pickSome = <T>(items: readonly T[], count: number, run: WeekRun, ...keys: (string | number)[]): T[] =>
  [...items]
    .map((item, i) => ({ item, r: roll(run, ...keys, i) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, count)
    .map(({ item }) => item);

const between = ([low, high]: [number, number], r: number): number => low + Math.floor(r * (high - low + 1));

// #region Starting

/** A new run from a seed: the duel master, the opponent, the schedule, the starting build, Sunday's story waiting. */
export const newWeekRun = (seed: number, data: WeekData): WeekRun => {
  const masters = Object.keys(data.masters);
  const master = pickOne(masters, seededRoll(seed, 'master')) ?? masters[0];
  const opponent = pickOne(data.enemies.duel, seededRoll(seed, 'opponent')) ?? data.enemies.duel[0];
  const schedule = generateWeek(seed, data.tuning.schedule);
  return {
    seed,
    master,
    schedule,
    opponent,
    phase: 'sunday',
    hp: data.start.hp,
    maxHp: data.start.hp,
    gold: data.start.gold,
    techniques: [...data.start.techniques],
    stances: data.start.stances.map((stance) => [...stance]),
    relics: [],
    potions: [],
    potionChance: data.tuning.potionChance.start,
    insight: 0,
    session: null,
    played: [],
    pending: { kind: 'story', story: data.masters[master].sunday },
    rested: false,
    events: [],
  };
};
// #endregion

// #region Where the run is

export const sessionOf = (run: WeekRun, id: string | null): Session | undefined =>
  id ? run.schedule.sessions.find((session) => session.id === id) : undefined;

/** The slot played next: 0 is Monday morning; `slots` once Friday evening is done. */
export const nextSlot = (run: WeekRun): number => run.played.length;

/** The session's last slot. */
export const endOf = (session: Session): number => session.start + session.activities.length - 1;

/** The sessions the player can join now: between sessions, any that hasn't started yet. */
export const choices = (run: WeekRun): Session[] => {
  if (run.phase !== 'week' || run.session || run.pending) return [];
  return run.schedule.sessions.filter((session) => session.start >= nextSlot(run));
};

/** Between sessions with nothing left to join: the rest of the week is dead slots. */
export const nothingToJoin = (run: WeekRun): boolean =>
  run.phase === 'week' && !run.session && !run.pending && choices(run).length === 0;

/** What the next slot holds, if the joined session has started: else it's a dead slot, rolled on arrival. */
const sessionActivity = (run: WeekRun): Activity | undefined => {
  const session = sessionOf(run, run.session);
  return session?.activities[nextSlot(run) - session.start];
};

export const isOver = (run: WeekRun): boolean => run.phase === 'won' || run.phase === 'lost';

/** What happens next. Pure: the scene calls the rule that goes with it. */
export const nextStep = (run: WeekRun): WeekStep => {
  if (isOver(run)) return 'over';
  switch (run.pending?.kind) {
    case 'story':
      return 'story';
    case 'boon':
      return 'boon';
    case 'fight':
      return 'fight';
    case 'reward':
      return 'reward';
    case 'shop':
      return 'shop';
  }
  if (run.phase === 'saturday') return run.rested ? 'duel' : 'rest';
  if (run.session || nothingToJoin(run)) return 'enter';
  return 'pick';
};

/** After every change: a finished session is left, and the week ends on Saturday once Friday evening is done. */
const tidy = (run: WeekRun, data: WeekData): void => {
  if (run.pending) return;
  const session = sessionOf(run, run.session);
  if (session && nextSlot(run) > endOf(session)) run.session = null;
  if (run.phase === 'week' && !run.session && nextSlot(run) >= data.tuning.schedule.slots) run.phase = 'saturday';
};
// #endregion

// #region Sunday

/** A story has been told. Sunday's reveal leads to the boons. */
export const finishStory = (run: WeekRun, data: WeekData): void => {
  if (run.pending?.kind !== 'story') return;
  run.pending = run.phase === 'sunday' ? { kind: 'boon', offer: pickSome(Object.keys(data.boons), 3, run, 'boons') } : null;
  tidy(run, data);
};

/** Takes Sunday's boon; the week begins. */
export const pickBoon = (run: WeekRun, data: WeekData, id: string): WeekEvent[] => {
  if (run.pending?.kind !== 'boon' || !run.pending.offer.includes(id)) return [];
  const boon = data.boons[id];
  const events: WeekEvent[] = [];
  switch (boon.effect.kind) {
    case 'maxHp':
      events.push(...raiseMaxHp(run, boon.effect.amount));
      break;
    case 'gold':
      events.push(addGold(run, boon.effect.amount));
      break;
    case 'relic': {
      const relic = randomRelic(run, data, 'boon');
      if (relic) events.push(...gainRelic(run, data, relic));
      break;
    }
    case 'technique': {
      const technique = pickSome(unowned(run, data), 1, run, 'boon-technique')[0];
      if (technique) events.push(gainTechnique(run, technique));
      break;
    }
    case 'potions':
      while (run.potions.length < data.tuning.potionSlots) {
        const potion = randomPotion(run, data, 'boon', run.potions.length);
        run.potions.push(potion);
        events.push({ kind: 'got', what: 'potion', id: potion });
      }
      break;
  }
  run.pending = null;
  run.phase = 'week';
  return events;
};
// #endregion

// #region The week

/** Joins a session that hasn't started yet; the slots before it are dead slots. */
export const join = (run: WeekRun, session: string): boolean => {
  if (!choices(run).some((c) => c.id === session)) return false;
  run.session = session;
  return true;
};

/**
 * Plays the next slot: the joined session's, or a dead slot's random activity,
 * rolled now. A fight or shop waits; the infirmary and treasure happen at once.
 */
export const enter = (run: WeekRun, data: WeekData): WeekEvent[] => {
  if (run.phase !== 'week' || run.pending || !(run.session || nothingToJoin(run))) return [];
  const slot = nextSlot(run);
  if (slot >= data.tuning.schedule.slots) return [];
  const inSession = sessionActivity(run);
  const activity = inSession ?? deadSlot(run, data, slot);
  run.played.push({ activity, session: inSession ? run.session : null });
  const events: WeekEvent[] = [];
  switch (activity) {
    case 'training':
    case 'elite':
      run.pending = fightAt(run, data, slot, activity);
      break;
    case 'event': {
      // events don't repeat: once they've all played, the slot only heals
      const left = data.events.filter((e) => !run.events.includes(e));
      const story = pickOne(left, roll(run, 'event', slot));
      if (story) {
        run.events.push(story);
        run.pending = { kind: 'story', story };
      } else events.push(...heal(run, data.tuning.noEvents));
      break;
    }
    case 'infirmary':
      events.push(...rest(run, data));
      break;
    case 'shop':
      run.pending = { kind: 'shop', stock: shopStock(run, data, `slot-${slot}`) };
      break;
    case 'treasure': {
      const relic = randomRelic(run, data, `slot-${slot}`);
      if (relic) events.push(...gainRelic(run, data, relic));
      break;
    }
  }
  tidy(run, data);
  return events;
};

/** A dead slot's activity: rolled when the player reaches it, with the fixed slots and the same rules as sessions. */
const deadSlot = (run: WeekRun, data: WeekData, slot: number): Activity => {
  let tries = 0;
  return rollActivity(slot, run.played[slot - 1]?.activity ?? null, data.tuning.schedule, () => roll(run, 'dead', slot, tries++));
};

/**
 * Who's fought in a slot. Training is against a beast. Sparring (`elite`) is
 * against a student, never the opponent: one with a fight of its own fights
 * as itself, the rest as a sparring fight dressed as them.
 */
const fightAt = (run: WeekRun, data: WeekData, slot: number, activity: Activity): WeekFight => {
  if (activity !== 'elite') {
    const enemy = pickOne(data.enemies.training, roll(run, 'enemy', slot)) ?? data.enemies.training[0];
    return { kind: 'fight', enemy, dressAs: null, rounds: data.tuning.rounds.training, stakes: 'training' };
  }
  const students = data.students.filter((s) => s !== run.opponent);
  const student = pickOne(students, roll(run, 'student', slot)) ?? students[0];
  const own = data.fighters.includes(student);
  const enemy = own ? student : pickOne(data.enemies.sparring, roll(run, 'enemy', slot)) ?? data.enemies.sparring[0];
  return { kind: 'fight', enemy, dressAs: own ? null : student, rounds: data.tuning.rounds.elite, stakes: 'elite' };
};

/** The infirmary: heals a share of max HP (more with a relic). */
const rest = (run: WeekRun, data: WeekData): WeekEvent[] => {
  const share = Math.max(data.tuning.infirmary, ...relicEffects(run, data, 'infirmary').map((e) => e.share));
  return heal(run, Math.ceil(run.maxHp * share));
};

/** Saturday morning: the infirmary, always. */
export const restSaturday = (run: WeekRun, data: WeekData): WeekEvent[] => {
  if (run.phase !== 'saturday' || run.rested) return [];
  run.rested = true;
  return rest(run, data);
};

/** Saturday afternoon: the duel, against the opponent, in full. */
export const startDuel = (run: WeekRun, data: WeekData): void => {
  if (run.phase !== 'saturday' || !run.rested || run.pending) return;
  run.pending = { kind: 'fight', enemy: run.opponent, dressAs: null, rounds: data.tuning.rounds.duel, stakes: 'duel' };
};
// #endregion

// #region Fights and rewards

/** How the fight went: a loss ends the run; a win gives gold, maybe a potion and a relic, and a technique to pick. */
export const resolveFight = (run: WeekRun, data: WeekData, outcome: WeekFightOutcome): WeekEvent[] => {
  const fight = run.pending;
  if (fight?.kind !== 'fight') return [];
  if (outcome.outcome !== 'won') {
    run.hp = 0;
    run.pending = null;
    run.phase = 'lost';
    return [];
  }
  run.hp = Math.max(1, Math.min(run.maxHp, Math.round(outcome.hp)));
  if (fight.stakes === 'duel') {
    run.pending = null;
    run.phase = 'won';
    return [];
  }
  const key = `fight-${run.played.length}`;
  const events: WeekEvent[] = [];
  // a relic's healing happens at once; everything else waits on the reward screen, one tap each
  const healing = relicEffects(run, data, 'healAfterFight').reduce((sum, e) => sum + e.amount, 0);
  if (healing > 0) events.push(...heal(run, healing));
  const items: RewardItem[] = [];
  const range = data.tuning.gold[fight.stakes];
  const bonus = relicEffects(run, data, 'goldAfterFight').reduce((sum, e) => sum + e.amount, 0);
  items.push({ kind: 'gold', amount: between(range, roll(run, key, 'gold')) + bonus });
  // StS's potion odds: a drop makes the next less likely, a miss more
  const { step } = data.tuning.potionChance;
  if (roll(run, key, 'potion') < run.potionChance) {
    run.potionChance = Math.max(0, run.potionChance - step);
    items.push({ kind: 'potion', id: randomPotion(run, data, key, 0) });
  } else {
    run.potionChance = Math.min(1, run.potionChance + step);
  }
  if (fight.stakes === 'elite') {
    const relic = randomRelic(run, data, key);
    if (relic) items.push({ kind: 'relic', id: relic });
  }
  const size = data.tuning.offer + run.insight + relicEffects(run, data, 'offer').reduce((sum, e) => sum + e.extra, 0);
  run.insight = 0;
  const offer = pickSome(unowned(run, data), size, run, key, 'offer');
  if (offer.length > 0) items.push({ kind: 'technique', offer });
  run.pending = { kind: 'reward', items };
  tidy(run, data);
  return events;
};

/** Whether a reward can be taken now: a potion needs a free slot. */
export const canClaim = (run: WeekRun, data: WeekData, item: RewardItem): boolean =>
  item.kind !== 'potion' || run.potions.length < data.tuning.potionSlots;

/**
 * Takes one reward from the list (gold, a potion, a relic); a technique takes
 * the one picked from its offer (`pick`). Once nothing's left, the reward screen
 * is done.
 */
export const claimReward = (run: WeekRun, data: WeekData, index: number, pick?: string): WeekEvent[] => {
  if (run.pending?.kind !== 'reward') return [];
  const item = run.pending.items[index];
  if (!item || !canClaim(run, data, item)) return [];
  if (item.kind === 'technique' && (!pick || !item.offer.includes(pick))) return [];
  const events: WeekEvent[] = [];
  switch (item.kind) {
    case 'gold':
      events.push(addGold(run, item.amount));
      break;
    case 'potion':
      run.potions.push(item.id);
      events.push({ kind: 'got', what: 'potion', id: item.id });
      break;
    case 'relic':
      events.push(...gainRelic(run, data, item.id));
      break;
    case 'technique':
      events.push(gainTechnique(run, pick!));
      break;
  }
  run.pending.items.splice(index, 1);
  if (run.pending.items.length === 0) leaveRewards(run, data);
  return events;
};

/** Leaves the reward screen; whatever wasn't taken is skipped. */
export const leaveRewards = (run: WeekRun, data: WeekData): void => {
  if (run.pending?.kind !== 'reward') return;
  run.pending = null;
  tidy(run, data);
};
// #endregion

// #region The shop

const shopStock = (run: WeekRun, data: WeekData, key: string): ShopItem[] => {
  const { shop } = data.tuning;
  const discount = Math.max(0, ...relicEffects(run, data, 'shopDiscount').map((e) => e.share));
  const price = (kind: ShopItem['kind'], i: number) => Math.round(between(shop.prices[kind], roll(run, key, kind, 'price', i)) * (1 - discount));
  const relics = Object.keys(data.relics).filter((r) => !run.relics.includes(r));
  return [
    ...pickSome(unowned(run, data), shop.techniques, run, key, 'techniques').map((id, i) => ({ kind: 'technique' as const, id, price: price('technique', i) })),
    ...pickSome(relics, shop.relics, run, key, 'relics').map((id, i) => ({ kind: 'relic' as const, id, price: price('relic', i) })),
    ...pickSome(Object.keys(data.potions), shop.potions, run, key, 'potions').map((id, i) => ({ kind: 'potion' as const, id, price: price('potion', i) })),
  ];
};

/** Whether a shop item can be bought: enough gold, and a free potion slot for a potion. */
export const canBuy = (run: WeekRun, data: WeekData, item: ShopItem): boolean =>
  run.gold >= item.price && (item.kind !== 'potion' || run.potions.length < data.tuning.potionSlots);

/** Buys the shop's item at this index. */
export const buy = (run: WeekRun, data: WeekData, index: number): WeekEvent[] => {
  if (run.pending?.kind !== 'shop') return [];
  const item = run.pending.stock[index];
  if (!item || !canBuy(run, data, item)) return [];
  run.pending.stock.splice(index, 1);
  const events: WeekEvent[] = [addGold(run, -item.price)];
  if (item.kind === 'technique') events.push(gainTechnique(run, item.id));
  else if (item.kind === 'relic') events.push(...gainRelic(run, data, item.id));
  else {
    run.potions.push(item.id);
    events.push({ kind: 'got', what: 'potion', id: item.id });
  }
  return events;
};

export const leaveShop = (run: WeekRun, data: WeekData): void => {
  if (run.pending?.kind !== 'shop') return;
  run.pending = null;
  tidy(run, data);
};
// #endregion

// #region The build

/** Drinks the potion at this index (outside fights, from its icon on the HUD). */
export const drink = (run: WeekRun, data: WeekData, index: number): WeekEvent[] => {
  const id = run.potions[index];
  const def: PotionDef | undefined = id ? data.potions[id] : undefined;
  if (!def || isOver(run)) return [];
  run.potions.splice(index, 1);
  switch (def.effect.kind) {
    case 'heal':
      return heal(run, def.effect.amount);
    case 'healShare':
      return heal(run, Math.ceil(run.maxHp * def.effect.share));
    case 'maxHp':
      return raiseMaxHp(run, def.effect.amount);
    case 'insight':
      run.insight += def.effect.extra;
      return [];
  }
};

/** Techniques and passives the player doesn't have yet. */
const unowned = (run: WeekRun, data: WeekData): string[] => Object.keys(data.techniques).filter((t) => !run.techniques.includes(t));

const randomRelic = (run: WeekRun, data: WeekData, key: string): string | undefined =>
  pickSome(Object.keys(data.relics).filter((r) => !run.relics.includes(r)), 1, run, key, 'relic')[0];

const randomPotion = (run: WeekRun, data: WeekData, key: string, i: number): string => {
  const ids = Object.keys(data.potions);
  return pickOne(ids, roll(run, key, 'potion-kind', i)) ?? ids[0];
};

/** The effects of the relics the player has, of one kind. */
const relicEffects = <K extends RelicEffect['kind']>(run: WeekRun, data: WeekData, kind: K): Extract<RelicEffect, { kind: K }>[] =>
  run.relics.map((id) => data.relics[id]?.effect).filter((e): e is Extract<RelicEffect, { kind: K }> => e?.kind === kind);

const gainTechnique = (run: WeekRun, id: string): WeekEvent => {
  if (!run.techniques.includes(id)) run.techniques.push(id);
  return { kind: 'got', what: 'technique', id };
};

const gainRelic = (run: WeekRun, data: WeekData, id: string): WeekEvent[] => {
  if (run.relics.includes(id)) return [];
  run.relics.push(id);
  const events: WeekEvent[] = [{ kind: 'got', what: 'relic', id }];
  const effect = data.relics[id]?.effect;
  if (effect?.kind === 'maxHp') events.push(...raiseMaxHp(run, effect.amount));
  return events;
};

const addGold = (run: WeekRun, amount: number): WeekEvent => {
  run.gold = Math.max(0, run.gold + amount);
  return { kind: 'gold', amount };
};

const heal = (run: WeekRun, amount: number): WeekEvent[] => {
  const healed = Math.min(amount, run.maxHp - run.hp);
  run.hp += healed;
  return healed > 0 ? [{ kind: 'heal', amount: healed }] : [];
};

const raiseMaxHp = (run: WeekRun, amount: number): WeekEvent[] => {
  run.maxHp += amount;
  run.hp += amount;
  return [{ kind: 'maxHp', amount }];
};

/** Ink's `add_hp`: heals, or hurts with a negative amount (never below 1: events don't end runs). */
export const addHp = (run: WeekRun, amount: number): WeekEvent[] => {
  if (amount >= 0) return heal(run, amount);
  const before = run.hp;
  run.hp = Math.max(1, run.hp + amount);
  return before > run.hp ? [{ kind: 'hurt', amount: before - run.hp }] : [];
};

/** Ink's `add_max_hp`. */
export const addMaxHp = (run: WeekRun, amount: number): WeekEvent[] => raiseMaxHp(run, amount);

/** Ink's `add_gold`, in a run: the run's own gold. */
export const addRunGold = (run: WeekRun, amount: number): WeekEvent[] => [addGold(run, amount)];

/** Ink's `add_technique`: a random new one with "", or that one. */
export const addTechnique = (run: WeekRun, data: WeekData, id: string): WeekEvent[] => {
  const pick = id || pickSome(unowned(run, data), 1, run, 'ink-technique', run.played.length)[0];
  return pick && data.techniques[pick] ? [gainTechnique(run, pick)] : [];
};

/** Ink's `pick_technique`: the techniques offered to pick one from (as after a fight), seeded by the slot. */
export const techniqueOffer = (run: WeekRun, data: WeekData): string[] =>
  pickSome(unowned(run, data), data.tuning.offer, run, 'ink-offer', run.played.length, run.techniques.length);

/** Takes a technique picked from an offer outside the spoils (an event's). */
export const takeTechnique = (run: WeekRun, data: WeekData, id: string): WeekEvent[] =>
  data.techniques[id] && !run.techniques.includes(id) ? [gainTechnique(run, id)] : [];

/** The actions that can go in the loadout's slots: the basics, and every active technique owned. */
export const loadoutActions = (run: WeekRun, data: WeekData): string[] => [
  ...Object.keys(data.basics),
  ...run.techniques.filter((id) => data.techniques[id] && !data.techniques[id].passive),
];

/**
 * Puts an action in a stance's slot, or empties it (`null`), from the menu's
 * Loadout tab. Only an action the player has (`loadoutActions`), in a slot
 * that exists. The same action can be in more than one slot.
 */
export const setLoadoutSlot = (run: WeekRun, data: WeekData, stance: number, slot: number, id: string | null): boolean => {
  const slots = run.stances[stance];
  if (!slots || slot < 0 || slot >= slots.length) return false;
  if (id !== null && !loadoutActions(run, data).includes(id)) return false;
  slots[slot] = id;
  return true;
};

/** Ink's `add_relic`: a random new one with "", or that one. */
export const addRelic = (run: WeekRun, data: WeekData, id: string): WeekEvent[] => {
  const pick = id || randomRelic(run, data, `ink-${run.played.length}`);
  return pick && data.relics[pick] ? gainRelic(run, data, pick) : [];
};

/** Ink's `add_potion`: a random one with "", or that one, if there's a free slot. */
export const addPotion = (run: WeekRun, data: WeekData, id: string): WeekEvent[] => {
  if (run.potions.length >= data.tuning.potionSlots) return [];
  const pick = id || randomPotion(run, data, `ink-${run.played.length}`, run.potions.length);
  if (!data.potions[pick]) return [];
  run.potions.push(pick);
  return [{ kind: 'got', what: 'potion', id: pick }];
};
// #endregion
