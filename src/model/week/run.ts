import { seededRoll } from '../random';
import { generateWeek } from './generate';
import type {
  Activity, EventDef, EventFight, OwnedStance, PotionDef, RelicEffect, RewardItem, Session, ShopItem, SlotOp, WeekData, WeekEvent, WeekFight, WeekFightOutcome, WeekRun,
  WeekStanceOffer,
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
  | 'stance' // Sunday and midweek: pick a named stance
  | 'pick' // between sessions: join one
  | 'enter' // on to the joined session's next slot
  | 'fight' // a fight is waiting
  | 'reward' // after a won fight: pick a technique
  | 'shop' // at a shop
  | 'infirmary' // at the infirmary: heal, treat or upgrade
  | 'rest' // Saturday morning's infirmary
  | 'duel' // Saturday afternoon
  | 'over'; // won or lost

const roll = (run: Pick<WeekRun, 'seed'>, ...keys: (string | number)[]): number => seededRoll(run.seed, ...keys);

const pickOne = <T>(items: readonly T[], r: number): T | undefined => items[Math.floor(r * items.length)];

/** Some of a list, in a seeded order. */
const pickSome = <T>(items: readonly T[], count: number, run: Pick<WeekRun, 'seed'>, ...keys: (string | number)[]): T[] =>
  [...items]
    .map((item, i) => ({ item, r: roll(run, ...keys, i) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, count)
    .map(({ item }) => item);

const between = ([low, high]: [number, number], r: number): number => low + Math.floor(r * (high - low + 1));

// #region Starting

/** A new run from a seed: the duel master, the opponent, the schedule, the starting build, and Sunday's story or its stances waiting. */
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
    maxHp: data.start.maxHp,
    gold: data.start.gold,
    stances: data.start.stances.map((slots) => ({ named: null, slots: [...slots], injuries: slots.map(() => null) })),
    equipped: data.start.stances.map((_, i) => i),
    relics: [],
    potions: [],
    potionChance: data.tuning.potionChance.start,
    insight: 0,
    session: null,
    played: [],
    pending: data.tuning.intro ? { kind: 'story', story: data.masters[master].sunday } : stanceOffer(seed, data),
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

/** The sessions the player can join now: between sessions, any running in the next slot, just starting or midway. */
export const choices = (run: WeekRun): Session[] => {
  if (run.phase !== 'week' || run.session || run.pending) return [];
  return run.schedule.sessions.filter((session) => session.start <= nextSlot(run) && nextSlot(run) <= endOf(session));
};

/** What the joined session holds in the next slot. */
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
    case 'stance':
      return 'stance';
    case 'fight':
      return 'fight';
    case 'reward':
      return 'reward';
    case 'shop':
      return 'shop';
    case 'infirmary':
      return 'infirmary';
  }
  if (run.phase === 'saturday') return run.rested ? 'duel' : 'rest';
  if (run.session) return 'enter';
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

/** A story has been told. Sunday's reveal leads to the stances; an event may lead to a `fight`. */
export const finishStory = (run: WeekRun, data: WeekData, fight?: EventFight): void => {
  if (run.pending?.kind !== 'story') return;
  run.pending = run.phase === 'sunday' ? stanceOffer(run.seed, data) : fight ? eventFight(run, data, fight) : null;
  tidy(run, data);
};

/** The named stances Sunday offers. */
const stanceOffer = (seed: number, data: WeekData): WeekStanceOffer =>
  ({ kind: 'stance', offer: pickSome(Object.keys(data.stances), data.tuning.stanceOffer, { seed }, 'stances') });

/**
 * Takes one of the named stances on offer. Sunday's names the starting stance
 * it suits, and the week begins; midweek's is another stance, with its one
 * action in it, waiting to be equipped.
 */
export const pickStance = (run: WeekRun, data: WeekData, id: string): boolean => {
  const { pending } = run;
  if (pending?.kind !== 'stance' || !pending.offer.includes(id)) return false;
  if (run.phase === 'sunday') {
    run.stances[data.stances[id].home].named = id;
    run.phase = 'week';
  } else {
    const slots: OwnedStance['slots'] = data.start.stances[0].map(() => null);
    const action = pending.actions?.[pending.offer.indexOf(id)];
    if (action) slots[data.techniques[action]?.slot ?? 0] = action;
    run.stances.push({ named: id, slots, injuries: slots.map(() => null) });
  }
  run.pending = null;
  tidy(run, data);
  return true;
};

/** Midweek's stances: named ones the player doesn't have, each with a random action. */
const midweekStances = (run: WeekRun, data: WeekData, slot: number): WeekStanceOffer | null => {
  const free = Object.keys(data.stances).filter((id) => !run.stances.some((s) => s.named === id));
  const offer = pickSome(free, data.tuning.stanceOffer, run, 'midweek', slot);
  if (offer.length === 0) return null;
  return { kind: 'stance', offer, actions: offer.map((_, i) => pickOne(dealt(data), roll(run, 'midweek-action', slot, i))!) };
};
// #endregion

// #region The week

/** Joins a session running now, until it ends. */
export const join = (run: WeekRun, session: string): boolean => {
  if (!choices(run).some((c) => c.id === session)) return false;
  run.session = session;
  return true;
};

/**
 * Plays the joined session's next slot. What it holds waits on the player (`pending`).
 */
export const enter = (run: WeekRun, data: WeekData): WeekEvent[] => {
  if (run.phase !== 'week' || run.pending || !run.session) return [];
  const slot = nextSlot(run);
  const activity = sessionActivity(run);
  if (!activity) return [];
  run.played.push({ activity, session: run.session });
  const events: WeekEvent[] = [];
  switch (activity) {
    case 'training':
    case 'elite':
      run.pending = fightAt(run, data, slot, activity);
      break;
    case 'event': {
      // events don't repeat: once they've all played, the slot only heals
      const left = data.events.filter((e) => !run.events.includes(e.story) && meets(run, e));
      const story = pickOne(left, roll(run, 'event', slot))?.story;
      if (story) {
        run.events.push(story);
        run.pending = { kind: 'story', story };
      } else events.push(...heal(run, data.tuning.noEvents));
      break;
    }
    case 'infirmary':
      run.pending = { kind: 'infirmary' };
      break;
    case 'shop':
      run.pending = { kind: 'shop', stock: shopStock(run, data, `slot-${slot}`) };
      break;
    case 'treasure':
      run.pending = midweekStances(run, data, slot);
      break;
  }
  tidy(run, data);
  return events;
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

/** Whether the player has what an event needs. */
const meets = (run: WeekRun, { needs }: EventDef): boolean =>
  run.gold >= (needs?.gold ?? 0) && (!needs?.injury || run.stances.some((s) => s.injuries.some(Boolean)));

/** A fight an event starts, against a beast. */
const eventFight = (run: WeekRun, data: WeekData, event: EventFight): WeekFight => {
  const stakes = event === 'full' ? 'elite' : 'training';
  const enemy = pickOne(data.enemies.training, roll(run, 'event-enemy', run.played.length)) ?? data.enemies.training[0];
  return { kind: 'fight', enemy, dressAs: 'beast', rounds: data.tuning.rounds[stakes], stakes, event };
};

/** What the infirmary would heal: a share of max HP (more with a relic). */
export const infirmaryHeals = (run: WeekRun, data: WeekData): number => {
  const share = Math.max(data.tuning.infirmary, ...relicEffects(run, data, 'infirmary').map((e) => e.share));
  return Math.min(run.maxHp - run.hp, Math.ceil(run.maxHp * share));
};

/** One thing at the infirmary, and it's done: heal, or treat or upgrade what's in a slot. */
export const atInfirmary = (run: WeekRun, data: WeekData, what: 'heal' | { op: 'treat' | 'upgrade'; at: LoadoutSlot }): WeekEvent[] => {
  if (run.pending?.kind !== 'infirmary') return [];
  if (what !== 'heal' && !canDo(run, data, what.op, what.at)) return [];
  const events = what === 'heal' ? heal(run, infirmaryHeals(run, data)) : changeSlot(run, data, what.op, what.at);
  run.pending = null;
  if (run.phase === 'saturday') run.rested = true;
  tidy(run, data);
  return events;
};

/** Saturday morning: the infirmary, always. */
export const restSaturday = (run: WeekRun): void => {
  if (run.phase === 'saturday' && !run.rested && !run.pending) run.pending = { kind: 'infirmary' };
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
  // an event's own prize: a relic, and nothing more
  if (fight.event === 'relic') {
    const relic = randomRelic(run, data, key);
    if (relic) items.push({ kind: 'relic', id: relic });
    run.pending = { kind: 'reward', items };
    return events;
  }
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
  const offer = pickSome(dealt(data), size, run, key, 'offer');
  if (offer.length > 0) items.push({ kind: 'technique', offer });
  run.pending = { kind: 'reward', items };
  tidy(run, data);
  return events;
};

/** Whether a reward can be taken now: a potion needs a free slot, and so does a technique. */
export const canClaim = (run: WeekRun, data: WeekData, item: RewardItem): boolean => {
  if (item.kind === 'potion') return run.potions.length < data.tuning.potionSlots;
  return item.kind !== 'technique' || slotsFor(run, data, 'place').length > 0;
};

/**
 * Takes one reward from the list (gold, a potion, a relic); a technique takes
 * the one picked from its offer (`pick`), for the empty slot it goes in (`at`). Once nothing's left, the reward screen
 * is done.
 */
export const claimReward = (run: WeekRun, data: WeekData, index: number, pick?: string, at?: LoadoutSlot): WeekEvent[] => {
  if (run.pending?.kind !== 'reward') return [];
  const item = run.pending.items[index];
  if (!item || !canClaim(run, data, item)) return [];
  if (item.kind === 'technique' && (!pick || !item.offer.includes(pick) || !at || !canDo(run, data, 'place', at))) return [];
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
      events.push(...placeAction(run, data, pick!, at!));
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
    ...pickSome(dealt(data), shop.techniques, run, key, 'techniques').map((id, i) => ({ kind: 'technique' as const, id, price: price('technique', i) })),
    ...pickSome(relics, shop.relics, run, key, 'relics').map((id, i) => ({ kind: 'relic' as const, id, price: price('relic', i) })),
    ...pickSome(Object.keys(data.potions), shop.potions, run, key, 'potions').map((id, i) => ({ kind: 'potion' as const, id, price: price('potion', i) })),
  ];
};

/** Whether a shop item can be bought: enough gold, and somewhere to put a potion or a technique. */
export const canBuy = (run: WeekRun, data: WeekData, item: ShopItem): boolean => {
  if (run.gold < item.price) return false;
  if (item.kind === 'potion') return run.potions.length < data.tuning.potionSlots;
  return item.kind !== 'technique' || slotsFor(run, data, 'place').length > 0;
};

/** Buys the shop's item at this index; a technique, for the empty slot it goes in (`at`). */
export const buy = (run: WeekRun, data: WeekData, index: number, at?: LoadoutSlot): WeekEvent[] => {
  if (run.pending?.kind !== 'shop') return [];
  const item = run.pending.stock[index];
  if (!item || !canBuy(run, data, item) || (item.kind === 'technique' && (!at || !canDo(run, data, 'place', at)))) return [];
  run.pending.stock.splice(index, 1);
  const events: WeekEvent[] = [addGold(run, -item.price)];
  if (item.kind === 'technique') events.push(...placeAction(run, data, item.id, at!));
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

/** Every action that can be dealt: all but the upgraded, the ones the player has too (another copy fills another slot). */
const dealt = (data: WeekData): string[] => Object.keys(data.techniques).filter((id) => data.techniques[id].upgrade !== null);

const randomRelic = (run: WeekRun, data: WeekData, key: string): string | undefined =>
  pickSome(Object.keys(data.relics).filter((r) => !run.relics.includes(r)), 1, run, key, 'relic')[0];

const randomPotion = (run: WeekRun, data: WeekData, key: string, i: number): string => {
  const ids = Object.keys(data.potions);
  return pickOne(ids, roll(run, key, 'potion-kind', i)) ?? ids[0];
};

/** The effects of the relics the player has, of one kind. */
const relicEffects = <K extends RelicEffect['kind']>(run: WeekRun, data: WeekData, kind: K): Extract<RelicEffect, { kind: K }>[] =>
  run.relics.map((id) => data.relics[id]?.effect).filter((e): e is Extract<RelicEffect, { kind: K }> => e?.kind === kind);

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

/** Raises max HP, and HP with it; or lowers it (below 0), HP only down to it. */
const raiseMaxHp = (run: WeekRun, amount: number): WeekEvent[] => {
  run.maxHp = Math.max(1, run.maxHp + amount);
  run.hp = amount > 0 ? run.hp + amount : Math.min(run.hp, run.maxHp);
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

/** Ink's `add_technique`: the action it gives: a random one with "", or that one. The player finds it a slot. */
export const givenTechnique = (run: WeekRun, data: WeekData, id: string): string | null =>
  id ? (data.techniques[id] ? id : null) : pickSome(dealt(data), 1, run, 'ink-technique', run.played.length)[0] ?? null;

/** Ink's `pick_technique`: the techniques offered to pick one from (as after a fight), seeded by the slot. */
export const techniqueOffer = (run: WeekRun, data: WeekData): string[] =>
  pickSome(dealt(data), data.tuning.offer, run, 'ink-offer', run.played.length);

/** Ink's `roll`: a number from `low` to `high`, seeded; `n` tells a story's rolls apart. */
export const inkRoll = (run: WeekRun, low: number, high: number, n: number): number =>
  between([low, high], roll(run, 'ink-roll', run.played.length, n));

/** Ink's `lose_potion`: a random potion is gone. */
export const losePotion = (run: WeekRun): WeekEvent[] => {
  const [id] = run.potions.splice(Math.floor(roll(run, 'lose-potion', run.played.length) * run.potions.length), 1);
  return id ? [{ kind: 'lost', what: 'potion', id }] : [];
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

// #region Stances and their slots

/** A slot of a stance the player owns (`stance`: its index in `run.stances`). */
export type LoadoutSlot = { stance: number; slot: number };

/** Every slot of every stance owned, equipped or not. */
const allSlots = (run: WeekRun): LoadoutSlot[] =>
  run.stances.flatMap(({ slots }, stance) => slots.map((_, slot) => ({ stance, slot })));

/** The slots something can be done to now, in every stance owned. An action under an injury can't be touched until it's treated. */
export const slotsFor = (run: WeekRun, data: WeekData, op: SlotOp): LoadoutSlot[] => {
  const open = allSlots(run).filter(({ stance, slot }) => !run.stances[stance].slots[slot] && !run.stances[stance].injuries[slot]);
  if (op === 'place' || (op === 'copy' && open.length === 0)) return op === 'place' ? open : [];
  return allSlots(run).filter(({ stance, slot }) => {
    const action = run.stances[stance].slots[slot];
    if (run.stances[stance].injuries[slot]) return op === 'treat' || op === 'empty';
    if (!action || op === 'treat') return false;
    return op !== 'upgrade' || !!data.techniques[action]?.upgrade;
  });
};

const canDo = (run: WeekRun, data: WeekData, op: SlotOp, at: LoadoutSlot): boolean =>
  slotsFor(run, data, op).some(({ stance, slot }) => stance === at.stance && slot === at.slot);

/** Puts an action in an empty slot, for good. */
export const placeAction = (run: WeekRun, data: WeekData, id: string, at: LoadoutSlot): WeekEvent[] => {
  if (!data.techniques[id] || !canDo(run, data, 'place', at)) return [];
  run.stances[at.stance].slots[at.slot] = id;
  return [{ kind: 'got', what: 'technique', id }];
};

/** What burning an action gives (`tuning.burn`): by whether it's a kind the player starts with, or upgraded. */
export const burnGives = (run: WeekRun, data: WeekData, id: string): { heal: number; maxHp: number } => {
  const { burn } = data.tuning;
  if (data.techniques[id]?.upgrade === null) return { heal: run.maxHp, maxHp: burn.maxHp };
  return { heal: data.start.stances.flat().includes(id) ? burn.heal : run.maxHp, maxHp: 0 };
};

/**
 * Does something to what's in a slot: `empty` takes out the action, or treats
 * the injury over it; `treat` treats an injury; `transform` swaps the action
 * for a random other one; `upgrade` upgrades it; `burn` takes it for HP;
 * `give` takes it (never an injury).
 */
export const changeSlot = (run: WeekRun, data: WeekData, op: Exclude<SlotOp, 'place' | 'copy'>, at: LoadoutSlot): WeekEvent[] => {
  if (!canDo(run, data, op, at)) return [];
  const stance = run.stances[at.stance];
  const injury = stance.injuries[at.slot];
  if (injury) {
    stance.injuries[at.slot] = null;
    return [{ kind: 'lost', what: 'injury', id: injury }];
  }
  const action = stance.slots[at.slot]!;
  switch (op) {
    case 'upgrade': {
      const id = data.techniques[action].upgrade!;
      stance.slots[at.slot] = id;
      return [{ kind: 'got', what: 'technique', id }];
    }
    case 'transform': {
      const others = dealt(data).filter((id) => id !== action && data.techniques[id].upgrade !== action);
      const id = pickOne(others, roll(run, 'transform', run.played.length, at.stance, at.slot))!;
      stance.slots[at.slot] = id;
      return [{ kind: 'got', what: 'technique', id }];
    }
    default: {
      stance.slots[at.slot] = null;
      const lost: WeekEvent = { kind: 'lost', what: 'technique', id: action };
      if (op !== 'burn') return [lost];
      const gives = burnGives(run, data, action);
      return [lost, ...(gives.maxHp > 0 ? raiseMaxHp(run, gives.maxHp) : []), ...heal(run, gives.heal)];
    }
  }
};

/** Ink's `upgrade_random`: this many actions upgraded at random, in any stance. */
export const upgradeRandom = (run: WeekRun, data: WeekData, count: number): WeekEvent[] =>
  pickSome(slotsFor(run, data, 'upgrade'), count, run, 'upgrade-random', run.played.length).flatMap((at) => changeSlot(run, data, 'upgrade', at));

/** Ink's `injure`: a random injury with "", or that one, in a random slot of an equipped stance, empty or not. */
export const injure = (run: WeekRun, data: WeekData, id: string): WeekEvent[] => {
  const free = allSlots(run).filter(({ stance, slot }) => run.equipped.includes(stance) && !run.stances[stance].injuries[slot]);
  // each injury so far rolls the next one apart
  const n = run.stances.flatMap((s) => s.injuries).filter(Boolean).length;
  const at = pickOne(free, roll(run, 'injury-slot', run.played.length, n));
  const injury = id || pickOne(Object.keys(data.injuries), roll(run, 'injury', run.played.length, n));
  if (!at || !injury || !data.injuries[injury]) return [];
  run.stances[at.stance].injuries[at.slot] = injury;
  return [{ kind: 'got', what: 'injury', id: injury }];
};

/** Ink's `treat_all`: every injury is gone. */
export const treatAll = (run: WeekRun, data: WeekData): WeekEvent[] =>
  slotsFor(run, data, 'treat').flatMap((at) => changeSlot(run, data, 'treat', at));

/** Swaps two slots of one stance, injuries and all: where a button is, not which stance it's in. */
export const swapSlots = (run: WeekRun, stance: number, a: number, b: number): boolean => {
  const owned = run.stances[stance];
  if (!owned || !(a in owned.slots) || !(b in owned.slots)) return false;
  for (const list of [owned.slots, owned.injuries]) [list[a], list[b]] = [list[b], list[a]];
  return true;
};

/** Swaps two stances' places: two equipped ones, or one equipped for one that isn't. */
export const swapStances = (run: WeekRun, a: number, b: number): boolean => {
  if (a === b || !run.stances[a] || !run.stances[b] || (!run.equipped.includes(a) && !run.equipped.includes(b))) return false;
  run.equipped = run.equipped.map((i) => (i === a ? b : i === b ? a : i));
  return true;
};
// #endregion
