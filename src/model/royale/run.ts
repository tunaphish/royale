import { seededRoll } from '../random';
import { darkOrder, exitsFrom, lastBellRung, litPassages, nextDark, placeDark } from './arena';
import { alive, castPlace, fall, fallAtBell, pickArrival } from './director';
import type { Dealt, Enemy, FightOutcome, RunContext, RunEvent, RunState, StoryletDef, Thread } from './types';

/**
 * A royale run's rules on the Old Campus (`docs/features/003-royale-arena.md`). Time is
 * beats: going through a passage or playing a storylet takes one, then the
 * world moves (bells ring, wings go dark, the dark wears at the player). Every
 * function mutates the run in place and returns what happened, for the
 * message box. Every roll is seeded by the run's seed and beat, so a reload
 * plays out the same.
 */

const between = (roll: number, [min, max]: [number, number]): number => min + Math.floor(roll * (max - min + 1));

const rollOf = (run: RunState) => (...keys: (string | number)[]): number =>
  seededRoll(run.seed, 'royale', run.week, run.beat, ...keys);

export { alive };

export const studentsLeft = (run: RunState): number => alive(run).length;

export const isOver = (run: RunState): boolean => !!run.you.out || studentsLeft(run) === 0;

/** The storylet a dealt key points at. */
export const storyletOf = (dealt: Dealt): { place: string; storylet: string } => {
  const at = dealt.indexOf(':');
  return { place: dealt.slice(0, at), storylet: dealt.slice(at + 1) };
};

const youFall = (run: RunState, by: string, events: RunEvent[]): void => {
  run.you.out = { beat: run.beat, by };
  run.you.hp = 0;
  run.fallen.push('you');
  run.pending = null;
  events.push({ kind: 'out', by });
};

/** Once the player is out, the rest of the match plays out at once: the weakest fall first. */
const afterOut = (run: RunState): void => {
  if (!run.you.out) return;
  const left = alive(run).sort((a, b) => run.students[a].hp - run.students[b].hp);
  while (left.length > 1) fall(run, left.shift()!, left[left.length - 1]);
  run.notices = [];
};

const record = (run: RunState, ctx: RunContext, student: string, event: string): void => {
  run.history.push({ student, event });
  ctx.state.addHistory(student, event);
};

export type NewRunOptions = {
  /** The game's seed: the week's lights come from it and the week, the rest from the run's own seed. */
  seed: number;
  week: number;
  playerHp: number;
};

/** A new run: this week's lights, the final place and the order wings go dark, where the player starts, and what each place holds. */
export const newRun = (ctx: RunContext, { seed, week, playerHp }: NewRunOptions): RunState => {
  const { data, state } = ctx;
  const { arena, storylets, tuning } = data;
  const runSeed = Math.floor(seededRoll(seed, 'royale-seed', week) * 0x7fffffff);
  const roll = (...keys: (string | number)[]) => seededRoll(runSeed, ...keys);
  const places = Object.keys(arena.places);
  const finalPlace = places[Math.floor(roll('final') * places.length)];
  const order = darkOrder(arena.places[finalPlace].wing, runSeed);
  // start away from the first wing to go dark, and not at the final place
  const starts = places.filter((p) => p !== finalPlace && arena.places[p].wing !== order[0]);
  const start = starts[Math.floor(roll('start') * starts.length)];

  // what each place holds: its signature storylets, then situations at a few places, then the pool
  const dealt: Record<string, string[]> = Object.fromEntries(places.map((p) => [p, [] as string[]]));
  const byKind = (kind: StoryletDef['kind']) => Object.keys(storylets).filter((id) => storylets[id].kind === kind);
  for (const id of byKind('signature')) for (const p of storylets[id].places ?? []) dealt[p]?.push(id);
  const situations = byKind('situation')
    .map((id) => ({ id, roll: roll('situation', id) }))
    .sort((a, b) => a.roll - b.roll)
    .slice(0, tuning.situations);
  const free = places
    .filter((p) => p !== finalPlace)
    .map((p) => ({ p, roll: roll('free', p) }))
    .sort((a, b) => a.roll - b.roll)
    .map(({ p }) => p);
  const withSituation = new Set<string>();
  for (const { id } of situations) {
    const allowed = storylets[id].places;
    const p = free.find((place) => !withSituation.has(place) && (!allowed || allowed.includes(place)));
    if (!p) continue;
    withSituation.add(p);
    dealt[p].push(id);
  }
  for (const p of places) {
    if (withSituation.has(p) || roll('pool', p) >= tuning.poolChance) continue;
    const pool = byKind('pool').filter((id) => !storylets[id].places || storylets[id].places!.includes(p));
    const id = pool[Math.floor(roll('pool-pick', p) * pool.length)];
    if (id) dealt[p].push(id);
  }

  const run: RunState = {
    seed: runSeed,
    week,
    beat: 0,
    lit: litPassages(arena, seed, week, tuning.litShare),
    order,
    bells: 0,
    finalPlace,
    you: { place: start, hp: playerHp, maxHp: playerHp },
    students: Object.fromEntries(data.students.map((id) => [id, { hp: tuning.studentHp }])),
    fallen: [],
    threads: {},
    dealt,
    cast: {},
    played: [],
    met: [],
    visited: [start],
    loot: { potions: 0, relics: [], rewards: [] },
    bets: [],
    fled: 0,
    injured: false,
    history: [],
    goldStart: state.gold,
    introduced: false,
    // the match opens with what goes dark first
    notices: [{ bell: 0, fallen: [], next: order[0] }],
    noticed: 0,
    lastFight: null,
    pending: null,
  };
  castPlace(run, ctx, start);
  return run;
};

/** The last fight: whoever is strongest is waiting at the final place; anyone else left fell on the way. */
const startFinal = (run: RunState, events: RunEvent[]): void => {
  if (run.pending || isOver(run) || run.you.place !== run.finalPlace || !lastBellRung(run)) return;
  const left = alive(run).sort((a, b) => run.students[b].hp - run.students[a].hp || a.localeCompare(b));
  const [strongest, ...rest] = left;
  if (!strongest) return;
  for (const student of rest) fall(run, student, strongest);
  run.pending = { kind: 'storylet', dealt: `${run.finalPlace}:final`, student: strongest };
  events.push({ kind: 'final', student: strongest });
};

/** The world's beat after the player's: a bell if it's time, then the dark's toll on the player. */
const worldBeat = (run: RunState, ctx: RunContext, events: RunEvent[]): void => {
  const { tuning, arena } = ctx.data;
  run.beat += 1;
  if (run.beat % tuning.bellEvery === 0 && run.bells < run.order.length) {
    run.bells += 1;
    fallAtBell(run, ctx);
    run.notices.push({ bell: run.bells, fallen: run.fallen.slice(run.noticed).filter((id) => id !== 'you'), next: nextDark(run) });
    run.noticed = run.fallen.length;
    events.push({ kind: 'bell', bell: run.bells });
  }
  if (!run.you.out && placeDark(run, arena, run.you.place)) {
    run.you.hp = Math.max(0, run.you.hp - tuning.dark.beat);
    events.push({ kind: 'darkToll', hp: tuning.dark.beat });
    if (run.you.hp === 0) youFall(run, 'dark', events);
  }
};

/** Arriving at a place: who's in its situations, maybe something out of the dark, maybe the final. */
const arrive = (run: RunState, ctx: RunContext, events: RunEvent[]): void => {
  if (isOver(run)) return;
  const place = run.you.place;
  if (!run.visited.includes(place)) run.visited.push(place);
  castPlace(run, ctx, place);
  if (lastBellRung(run) && place === run.finalPlace) {
    startFinal(run, events);
    return;
  }
  if (!run.pending && placeDark(run, ctx.data.arena, place) && rollOf(run)('beast', place) < ctx.data.tuning.dark.beast) {
    const faunas = Object.keys(ctx.data.fauna);
    const fauna = faunas[Math.floor(rollOf(run)('which-beast') * faunas.length)];
    if (fauna) {
      run.pending = { kind: 'fight', enemy: { kind: 'fauna', fauna }, ambush: 'them' };
      events.push({ kind: 'ambushed' });
    }
  }
};

/** Whether the player can act on the map: nothing pending, no bell to read, still in it. */
export const canAct = (run: RunState): boolean => !isOver(run) && !run.pending && run.notices.length === 0;

/** Goes through a passage: the dark's toll if it's dark, a beat, then whatever's there. */
export const go = (run: RunState, ctx: RunContext, passageId: string): RunEvent[] => {
  if (!canAct(run)) return [];
  const exit = exitsFrom(run, ctx.data, ctx.state, run.you.place).find((e) => e.passage.id === passageId);
  if (!exit) return [];
  const events: RunEvent[] = [];
  run.you.place = exit.to;
  events.push({ kind: 'moved', to: exit.to, dark: exit.dark });
  if (exit.dark) {
    const toll = ctx.data.tuning.dark.passage;
    run.you.hp = Math.max(0, run.you.hp - toll);
    events.push({ kind: 'darkToll', hp: toll });
    if (run.you.hp === 0) youFall(run, 'dark', events);
  }
  if (!run.you.out) worldBeat(run, ctx, events);
  arrive(run, ctx, events);
  afterOut(run);
  return events;
};

/** The storylets that can be played here now: dealt here, not played, known if they need knowing, with a student if they need one. */
export const available = (run: RunState, ctx: RunContext, place = run.you.place): Dealt[] =>
  (run.dealt[place] ?? [])
    .map((id) => `${place}:${id}`)
    .filter((dealt) => {
      const def = ctx.data.storylets[storyletOf(dealt).storylet];
      if (!def || run.played.includes(dealt)) return false;
      if (def.knows && !ctx.state.knows(def.knows)) return false;
      if ((def.kind === 'situation' || def.kind === 'payoff') && !run.cast[dealt]) return false;
      return true;
    });

/** One of the storylets here, picked at random (seeded): the one that plays as the player arrives. */
export const pickStorylet = (run: RunState, ctx: RunContext): Dealt | undefined => {
  const here = available(run, ctx);
  return here[Math.floor(rollOf(run)('pick', run.you.place) * here.length)];
};

/** The intro (being brought in) has played: the player is in the arena. */
export const introduce = (run: RunState): void => {
  run.introduced = true;
};

/** Starts a storylet here: it's pending until its story ends (`finishStorylet`). A bell still to be heard doesn't stop it. */
export const play = (run: RunState, ctx: RunContext, dealt: Dealt): boolean => {
  if (isOver(run) || run.pending || !available(run, ctx).includes(dealt)) return false;
  const student = run.cast[dealt];
  run.played.push(dealt);
  if (student && !run.met.includes(student)) run.met.push(student);
  run.pending = { kind: 'storylet', dealt, student };
  return true;
};

/** What a story answered through ink: a fight to start when it ends. */
export type StoryAnswer = { fight: string; ambush?: 'you' | 'them' };

const enemyOf = (ctx: RunContext, who: string): Enemy | null => {
  if (who in ctx.data.fauna) return { kind: 'fauna', fauna: who };
  if (ctx.data.students.includes(who)) return { kind: 'student', student: who };
  return null;
};

/**
 * After a storylet's story: a fight it asked for (`fight(who)` in ink), or a
 * beat. An `after` knot, played once a fight it started was over, takes no beat.
 */
export const finishStorylet = (run: RunState, ctx: RunContext, answer?: StoryAnswer): RunEvent[] => {
  const pending = run.pending;
  if (pending?.kind !== 'storylet') return [];
  const events: RunEvent[] = [];
  run.pending = null;
  // the final is always a fight, whatever its story said
  const final = ctx.data.storylets[storyletOf(pending.dealt).storylet]?.kind === 'final';
  if (final && !answer && pending.student) answer = { fight: pending.student };
  const enemy = answer && enemyOf(ctx, answer.fight);
  const standing = enemy?.kind !== 'student' || !run.students[enemy.student]?.out;
  if (enemy && standing && !run.you.out) {
    // caught off guard by someone walking in, the player doesn't strike first
    const ambush = answer!.ambush ?? (pending.offGuard === 'you' ? 'them' : undefined);
    run.pending = { kind: 'fight', enemy, ambush, from: { dealt: pending.dealt, student: pending.student } };
    return events;
  }
  if (!pending.after) worldBeat(run, ctx, events);
  // a bell may have left the player at the final place
  if (lastBellRung(run) && run.you.place === run.finalPlace) startFinal(run, events);
  else if (!pending.after) walkIn(run, ctx);
  afterOut(run);
  return events;
};

/** After a beat at a place, a student may walk in on the player: an arrival, pending like any storylet. */
const walkIn = (run: RunState, ctx: RunContext): void => {
  if (isOver(run) || run.pending) return;
  const arrival = Object.keys(ctx.data.storylets).find((id) => ctx.data.storylets[id].kind === 'arrival');
  const student = arrival && pickArrival(run, ctx);
  if (!student) return;
  if (!run.met.includes(student)) run.met.push(student);
  const offGuard = rollOf(run)('off-guard', student) < 0.5 ? 'you' : 'them';
  run.pending = { kind: 'storylet', dealt: `${run.you.place}:${arrival}`, student, offGuard };
};

/** What a fight in Battle came to: the player's HP, loot, fleeing, or the end of their royale. Then the storylet's `after` knot, if it started it. */
export const resolveFight = (run: RunState, ctx: RunContext, fight: FightOutcome): RunEvent[] => {
  const pending = run.pending;
  if (pending?.kind !== 'fight') return [];
  const { tuning, fauna, relics, rewards } = ctx.data;
  const { enemy } = pending;
  const events: RunEvent[] = [];
  const roll = rollOf(run);
  run.pending = null;
  run.lastFight = fight.outcome;
  run.you.hp = Math.max(0, Math.min(run.you.maxHp, Math.round(fight.hp)));
  const student = enemy.kind === 'student' ? enemy.student : undefined;

  if (fight.outcome === 'lost' || run.you.hp === 0) {
    run.injured = fight.lastBlow >= tuning.injury.lastBlow || (!!student && roll('injury') < tuning.injury.chance);
    if (student) record(run, ctx, student, 'beat-you');
    youFall(run, enemy.kind === 'student' ? enemy.student : enemy.fauna, events);
    afterOut(run);
    return events;
  }

  if (fight.outcome === 'fled') {
    const gold = Math.floor(ctx.state.gold * tuning.flee.goldShare);
    ctx.state.addGold(-gold);
    const hp = Math.max(0, Math.min(run.you.hp - 1, Math.ceil(run.you.maxHp * tuning.flee.hpShare)));
    run.you.hp -= hp;
    run.fled += 1;
    if (student) record(run, ctx, student, 'fled');
    const exits = exitsFrom(run, ctx.data, ctx.state, run.you.place);
    const to = exits[Math.floor(roll('flee') * exits.length)]?.to;
    if (to) run.you.place = to;
    events.push({ kind: 'fled', gold, hp });
  } else if (enemy.kind === 'fauna') {
    const def = fauna[enemy.fauna];
    const gold = between(roll('fauna-gold'), def.gold);
    ctx.state.addGold(gold);
    const reward = roll('fauna-reward') < def.rewardChance ? pickKey(Object.keys(rewards), roll('reward')) : undefined;
    if (reward) run.loot.rewards.push(reward);
    events.push({ kind: 'beatFauna', gold, reward });
  } else {
    fall(run, enemy.student, 'you');
    const gold = between(roll('loot-gold'), tuning.studentGold);
    ctx.state.addGold(gold);
    const relic = pickKey(Object.keys(relics).filter((id) => !run.loot.relics.includes(id)), roll('relic'));
    if (relic) run.loot.relics.push(relic);
    const reward = pickKey(Object.keys(rewards), roll('reward'));
    if (reward) run.loot.rewards.push(reward);
    record(run, ctx, enemy.student, 'beaten');
    ctx.state.addDisposition(enemy.student, tuning.beatDisposition);
    events.push({ kind: 'beatStudent', student: enemy.student, gold, relic, reward });
  }
  worldBeat(run, ctx, events);
  // the storylet that started it carries on, unless fleeing took the player away
  if (pending.from && fight.outcome === 'won' && !isOver(run)) {
    run.pending = { kind: 'storylet', dealt: pending.from.dealt, student: pending.from.student, after: true };
  } else if (fight.outcome === 'fled') {
    arrive(run, ctx, events);
  }
  if (!run.pending && lastBellRung(run) && run.you.place === run.finalPlace) startFinal(run, events);
  afterOut(run);
  return events;
};

const pickKey = (keys: string[], roll: number): string | undefined => keys[Math.floor(roll * keys.length)];

/** Drinks a potion, on the map. Takes no beat. */
export const drinkPotion = (run: RunState, ctx: RunContext): RunEvent[] => {
  if (!canAct(run) || run.loot.potions === 0 || run.you.hp >= run.you.maxHp) return [];
  run.loot.potions -= 1;
  const before = run.you.hp;
  run.you.hp = Math.min(run.you.maxHp, run.you.hp + ctx.data.tuning.potion.heal);
  return [{ kind: 'potion', hp: run.you.hp - before }];
};

/** Takes the oldest bell off the queue, once the player has read it. The final may be waiting. */
export const dismissNotice = (run: RunState): RunEvent[] => {
  run.notices.shift();
  const events: RunEvent[] = [];
  if (run.notices.length === 0) startFinal(run, events);
  return events;
};

// What ink does to the run (`story/inkBindings.ts`), through the scene.

/** Opens, replaces or (with `''`) closes a student's thread. */
export const setThread = (run: RunState, student: string, kind: Thread | ''): void => {
  if (!(student in run.students)) return;
  if (kind === '') delete run.threads[student];
  else run.threads[student] = { kind, beat: run.beat };
};

/** Heals or hurts the player. A storylet can hurt, but never finish them off. */
export const addHp = (run: RunState, amount: number): void => {
  run.you.hp = Math.max(1, Math.min(run.you.maxHp, run.you.hp + amount));
};

/** Gives loot: `potion`, a relic or the new reward, by ID. Unknown IDs do nothing. */
export const addLoot = (run: RunState, ctx: RunContext, id: string): void => {
  if (id === 'potion') run.loot.potions += 1;
  else if (id in ctx.data.relics && !run.loot.relics.includes(id)) run.loot.relics.push(id);
  else if (id in ctx.data.rewards) run.loot.rewards.push(id);
};

/** The boiler room's switch: the wing due to go dark next holds on one bell longer (it swaps with the one after). Not the final wing. */
export const keepLit = (run: RunState): boolean => {
  const next = run.bells;
  if (next + 1 >= run.order.length - 1) return false;
  [run.order[next], run.order[next + 1]] = [run.order[next + 1], run.order[next]];
  const notice = run.notices.find((n) => n.bell === run.bells);
  if (notice) notice.next = nextDark(run);
  return true;
};

/** Records something with a student, from ink (`add_history`), so the results list it. */
export const recordHistory = (run: RunState, student: string, event: string): void => {
  run.history.push({ student, event });
};

