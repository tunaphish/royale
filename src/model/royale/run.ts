import { seededRoll } from '../random';
import { dispositionBand } from '../disposition';
import { studentIntel } from '../conditions';
import { generateMap, neighbours, stepToward } from './map';
import { goodNodes, safeNodes, shrunk, siteStatus, zoneDamage, zoneSchedule } from './zones';
import type { Enemy, FightOutcome, MeetOption, RunContext, RunEvent, RunState } from './types';

/**
 * A royale run's rules. Turn-based: the player picks an action, it resolves,
 * then the world takes as many ticks as it cost (other students move and
 * fight, zones advance, zone damage lands). Every function mutates the
 * run in place and returns what happened, for the message box. Every roll is
 * seeded by the run's seed and tick, so a reload plays out the same.
 */

/** The world's off-screen half: what a tick does without the player. */

const between = (roll: number, [min, max]: [number, number]): number => min + Math.floor(roll * (max - min + 1));

const rollOf = (run: RunState) => (...keys: (string | number)[]): number =>
  seededRoll(run.seed, 'royale', run.week, run.tick, ...keys);

const alive = (run: RunState): string[] => Object.keys(run.students).filter((id) => !run.students[id].out).sort();

export const studentsLeft = (run: RunState): number => alive(run).length;

export const isOver = (run: RunState): boolean => !!run.you.out || studentsLeft(run) === 0;

const fall = (run: RunState, student: string, by: string): void => {
  run.students[student].out = { tick: run.tick, by };
  run.fallen.push(student);
  run.parted = run.parted.filter((id) => id !== student);
};

const youFall = (run: RunState, by: string, events: RunEvent[]): void => {
  run.you.out = { tick: run.tick, by };
  run.you.hp = 0;
  run.fallen.push('you');
  run.pending = null;
  events.push({ kind: 'out', by });
};

/** Two students on one node, off screen: a roll weighted by HP picks the winner, who loses some HP. */
const simFight = (run: RunState, ctx: RunContext, a: string, b: string): void => {
  const roll = rollOf(run);
  const sa = run.students[a];
  const sb = run.students[b];
  const aWins = roll('fight', a, b) < sa.hp / (sa.hp + sb.hp);
  const [winner, loser] = aWins ? [a, b] : [b, a];
  fall(run, loser, winner);
  const w = run.students[winner];
  w.hp = Math.max(1, w.hp - between(roll('loss', winner), ctx.data.tuning.sim.winnerLoss));
};

/** One tick of the world. The player's own encounters are checked by the caller. */
export const worldTick = (run: RunState, ctx: RunContext, events: RunEvent[]): void => {
  const { tuning } = ctx.data;
  run.tick += 1;
  const roll = rollOf(run);

  // students move: toward safety if they're outside it (or their rest site is marked), else wander or stay
  const good = goodNodes(run, tuning);
  for (const id of alive(run)) {
    const student = run.students[id];
    let to = student.node;
    if (!good.has(student.node)) {
      to = stepToward(run.map, student.node, good, roll('step', id));
    } else if (roll('wander', id) < tuning.sim.wander) {
      const options = neighbours(run.map, student.node).filter((next) => good.has(next));
      if (options.length > 0) to = options[Math.floor(roll('where', id) * options.length)];
    }
    if (to !== student.node) {
      student.node = to;
      student.hidden = false;
      run.parted = run.parted.filter((other) => other !== id);
    } else {
      student.hidden = roll('hide', id) < tuning.sim.hide;
    }
  }

  // students sharing a node fight, unless the player's there to meet them
  const byNode = new Map<string, string[]>();
  for (const id of alive(run)) {
    const { node } = run.students[id];
    if (!run.you.out && node === run.you.node) continue;
    byNode.set(node, [...(byNode.get(node) ?? []), id]);
  }
  for (const ids of byNode.values()) {
    while (ids.length > 1) {
      simFight(run, ctx, ids[0], ids[1]);
      ids.splice(run.students[ids[0]].out ? 0 : 1, 1);
    }
  }

  // zone damage, outside every safe zone
  const safe = safeNodes(run, tuning);
  const damage = zoneDamage(run, tuning);
  for (const id of alive(run)) {
    const student = run.students[id];
    if (safe.has(student.node)) continue;
    student.hp -= damage;
    if (student.hp <= 0) fall(run, id, 'zone');
  }
  if (!run.you.out && !safe.has(run.you.node)) {
    run.you.hp = Math.max(0, run.you.hp - damage);
    events.push({ kind: 'zoneDamage', hp: damage });
    if (run.you.hp === 0) youFall(run, 'zone', events);
  }

  // rest sites marked and going out; each one out tells who has fallen since the last
  for (const zone of run.zones) {
    if (zone.markedAt === run.tick) events.push({ kind: 'marked', site: zone.site });
    if (zone.outAt === run.tick) {
      events.push({ kind: 'siteOut', site: zone.site });
      if (!run.you.out) run.notices.push({ site: zone.site, fallen: run.fallen.slice(run.noticed).filter((id) => id !== 'you') });
      run.noticed = run.fallen.length;
    }
  }
  if (run.zones.length > 0 && run.zones.every((zone) => run.tick >= zone.outAt)) run.finalKnown = true;
  if (run.tick === tuning.zones.shrinkAt) events.push({ kind: 'shrunk' });
};

/** The player's half. */

export type NewRunOptions = {
  seed: number;
  week: number;
  playerHp: number;
};

/** A new run: the map, the zones' schedule, everyone's spawn, and what the week's intel reveals. */
export const newRun = (ctx: RunContext, { seed, week, playerHp }: NewRunOptions): RunState => {
  const { data, state } = ctx;
  const runSeed = Math.floor(seededRoll(seed, 'royale-seed', week) * 0x7fffffff);
  const map = generateMap(runSeed, data.tuning, Object.keys(data.fauna), Object.keys(data.events));
  const schedule = zoneSchedule(map, runSeed, data.tuning);

  // spawns: random quiet nodes (no rest site, fauna or event), nobody sharing
  const spawns = Object.values(map.nodes)
    .filter((node) => node.kind === 'empty' || node.kind === 'cache')
    .map((node) => ({ id: node.id, roll: seededRoll(runSeed, 'spawn', node.id) }))
    .sort((a, b) => a.roll - b.roll)
    .map(({ id }) => id);
  const students = Object.fromEntries(data.students.map((id, i) => [id, {
    node: spawns[(i + 1) % spawns.length],
    hp: data.tuning.studentHp,
    hidden: false,
  }]));

  const run: RunState = {
    seed: runSeed,
    week,
    tick: 0,
    map,
    ...schedule,
    finalKnown: state.knowsIntel('match-rules'),
    you: { node: spawns[0], hp: playerHp, maxHp: playerHp, hidden: false },
    students,
    fallen: [],
    known: { [spawns[0]]: true },
    seen: { tick: 0, nodes: [], students: data.students.filter((id) => state.knowsIntel(studentIntel('deck', id))) },
    emptied: {},
    investigated: {},
    parted: [],
    done: [],
    loot: { potions: 0, relics: [], rewards: [] },
    bets: [],
    fled: 0,
    injured: false,
    history: [],
    goldStart: state.gold,
    notices: [],
    noticed: 0,
    pending: null,
  };
  // an old map of the arena: about half the nodes' contents
  if (state.knowsIntel('match-biome')) {
    for (const id of Object.keys(map.nodes)) {
      if (seededRoll(runSeed, 'intel', id) < 0.5) run.known[id] = true;
    }
  }
  return run;
};

/** Whether the player can see a student now: on their node, or on a node scouted (or a student spotted) this tick. */
export const canSee = (run: RunState, student: string): boolean => {
  const s = run.students[student];
  if (!s || s.out) return false;
  if (s.node === run.you.node) return !s.hidden || !!run.pending;
  if (run.seen.tick !== run.tick) return false;
  return run.seen.students.includes(student) || (run.seen.nodes.includes(s.node) && !s.hidden);
};

const record = (run: RunState, ctx: RunContext, student: string, event: string): void => {
  run.history.push({ student, event });
  ctx.state.addHistory(student, event);
};

/** Spends ticks; stops early if the player falls. */
const spend = (run: RunState, ctx: RunContext, ticks: number, events: RunEvent[]): void => {
  for (let i = 0; i < ticks && !isOver(run); i++) worldTick(run, ctx, events);
};

/** The options drawn for a student met on the map. Hostile students always fight. *To revisit: disposition, history and goals should decide.* */
const meetingOptions = (run: RunState, ctx: RunContext, student: string): MeetOption[] => {
  if (dispositionBand(ctx.state.disposition(student)) === 'hostile') return ['fight'];
  const encounter = ctx.data.encounters[student] ?? {};
  const pool: MeetOption[] = [];
  if (!run.done.includes(`talk:${student}`)) pool.push('talk');
  if (encounter.tent && !run.done.includes(`tent:${student}`)) pool.push('tent');
  if (!run.bets.includes(student)) pool.push('bet');
  const roll = rollOf(run);
  const drawn = pool
    .map((option) => ({ option, roll: roll('option', student, option) }))
    .sort((a, b) => a.roll - b.roll)
    .slice(0, 1 + Math.floor(roll('options', student) * 2))
    .map(({ option }) => option);
  const options: MeetOption[] = ['fight', ...drawn];
  // in the final zone there's nowhere to go
  if (!shrunk(run, ctx.data.tuning)) options.push('leave');
  return options;
};

/** Students on the player's node now, who haven't been left alone. */
const visitors = (run: RunState, ctx: RunContext): string[] => {
  const ignoreParted = shrunk(run, ctx.data.tuning);
  return alive(run).filter((id) => run.students[id].node === run.you.node && (ignoreParted || !run.parted.includes(id)));
};

/** After the world moved: a student who walked in. A hidden player can ambush them, until only the final zone is left. */
const checkVisitors = (run: RunState, ctx: RunContext): void => {
  if (isOver(run) || run.pending) return;
  const [student] = visitors(run, ctx);
  if (!student) return;
  if (run.you.hidden && !shrunk(run, ctx.data.tuning)) {
    run.pending = { kind: 'passing', student };
    return;
  }
  run.you.hidden = false;
  run.pending = { kind: 'meeting', student, options: meetingOptions(run, ctx, student) };
};

/** Arriving at a node: whoever's there (a hidden student ambushes a fast mover), else what the node holds. */
const arrive = (run: RunState, ctx: RunContext, careful: boolean): void => {
  if (isOver(run)) return;
  const here = visitors(run, ctx);
  const hiding = careful ? undefined : here.find((id) => run.students[id].hidden);
  if (hiding) {
    run.students[hiding].hidden = false;
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: hiding }, ambush: 'them' };
    return;
  }
  if (here.length > 0) {
    run.students[here[0]].hidden = false;
    run.pending = { kind: 'meeting', student: here[0], options: meetingOptions(run, ctx, here[0]) };
    return;
  }
  const node = run.map.nodes[run.you.node];
  if (run.emptied[node.id]) return;
  if (node.kind === 'fauna' && node.fauna) run.pending = { kind: 'fight', enemy: { kind: 'fauna', fauna: node.fauna } };
  if (node.kind === 'event' && node.event) {
    run.pending = { kind: 'scene', scene: 'event', event: node.event, story: ctx.data.events[node.event].story };
  }
};

/** After the player's turn: once they're out, the rest of the match plays out at once. */
const afterAction = (run: RunState, ctx: RunContext): void => {
  if (!run.you.out) return;
  const ignored: RunEvent[] = [];
  for (let guard = 0; guard < 300 && studentsLeft(run) > 1; guard++) worldTick(run, ctx, ignored);
  // still standing after all that: the weakest fall first
  const left = alive(run).sort((a, b) => run.students[a].hp - run.students[b].hp);
  while (left.length > 1) fall(run, left.shift()!, 'zone');
  run.notices = [];
};

export type RunAction =
  | { kind: 'move'; to: string; careful?: boolean }
  | { kind: 'stay' }
  | { kind: 'investigate' }
  | { kind: 'hide' }
  | { kind: 'scout' }
  | { kind: 'rest' }
  | { kind: 'potion' }
  | { kind: 'buy' };

/** Whether the player's at a rest site that hasn't gone out. */
export const atRestSite = (run: RunState): boolean =>
  run.map.nodes[run.you.node].kind === 'rest' && siteStatus(run, run.you.node) !== 'out';

/** Whether an action can be taken now. */
export const canAct = (run: RunState, ctx: RunContext, action: RunAction): boolean => {
  if (isOver(run) || run.pending || run.notices.length > 0) return false;
  switch (action.kind) {
    case 'move':
      return neighbours(run.map, run.you.node).includes(action.to);
    case 'rest':
      return atRestSite(run) && run.you.hp < run.you.maxHp;
    case 'potion':
      return run.loot.potions > 0 && run.you.hp < run.you.maxHp;
    case 'buy':
      return atRestSite(run) && ctx.state.gold >= ctx.data.tuning.potion.price;
    default:
      return true;
  }
};

/** Ticks an action costs. */
export const actionTicks = (action: RunAction): number => {
  if (action.kind === 'move') return action.careful ? 2 : 1;
  if (action.kind === 'potion' || action.kind === 'buy') return 0;
  return 1;
};

/** Takes an action on the map: applies it, lets the world tick, and checks who turned up. */
export const act = (run: RunState, ctx: RunContext, action: RunAction): RunEvent[] => {
  if (!canAct(run, ctx, action)) return [];
  const { tuning } = ctx.data;
  const events: RunEvent[] = [];
  const roll = rollOf(run);
  const heal = (amount: number) => {
    const before = run.you.hp;
    run.you.hp = Math.min(run.you.maxHp, run.you.hp + amount);
    return run.you.hp - before;
  };

  switch (action.kind) {
    case 'move': {
      run.you.node = action.to;
      run.you.hidden = false;
      run.parted = [];
      run.known[action.to] = true;
      events.push({ kind: 'moved', to: action.to, careful: !!action.careful });
      spend(run, ctx, actionTicks(action), events);
      arrive(run, ctx, !!action.careful);
      afterAction(run, ctx);
      return events;
    }
    case 'potion':
      run.loot.potions -= 1;
      events.push({ kind: 'potion', hp: heal(tuning.potion.heal) });
      return events;
    case 'buy':
      ctx.state.addGold(-tuning.potion.price);
      run.loot.potions += 1;
      events.push({ kind: 'bought' });
      return events;
    case 'stay':
      run.you.hidden = false;
      events.push({ kind: 'stayed' });
      break;
    case 'hide':
      run.you.hidden = true;
      events.push({ kind: 'hid' });
      break;
    case 'rest':
      run.you.hidden = false;
      events.push({ kind: 'rested', hp: heal(Math.round(run.you.maxHp * tuning.rest)) });
      break;
    case 'investigate':
      run.you.hidden = false;
      events.push(investigate(run, ctx, roll));
      break;
    case 'scout':
      run.you.hidden = false;
      break;
  }
  spend(run, ctx, actionTicks(action), events);
  if (action.kind === 'scout' && !isOver(run)) {
    const nodes = neighbours(run.map, run.you.node);
    for (const node of nodes) run.known[node] = true;
    run.seen = { tick: run.tick, nodes, students: [] };
    events.push({ kind: 'scouted', students: alive(run).filter((id) => canSee(run, id) && run.students[id].node !== run.you.node) });
  }
  checkVisitors(run, ctx);
  afterAction(run, ctx);
  return events;
};

/** Looks around the node for loot. Caches are rich once; every try on a node halves the odds. */
const investigate = (run: RunState, ctx: RunContext, roll: ReturnType<typeof rollOf>): RunEvent => {
  const { tuning, rewards } = ctx.data;
  const node = run.map.nodes[run.you.node];
  const tries = run.investigated[node.id] ?? 0;
  run.investigated[node.id] = tries + 1;
  const cache = node.kind === 'cache' && !run.emptied[node.id];
  const odds = (cache ? tuning.investigate.cacheOdds : tuning.investigate.odds) / 2 ** tries;
  if (roll('investigate') >= odds) return { kind: 'nothing' };

  if (cache) {
    run.emptied[node.id] = true;
    const gold = between(roll('cache-gold'), tuning.investigate.cacheGold);
    ctx.state.addGold(gold);
    const potion = roll('cache-potion') < 0.5;
    if (potion) run.loot.potions += 1;
    return { kind: 'found', gold, potion };
  }
  const what = roll('what');
  if (what < 0.6) {
    const gold = between(roll('gold'), tuning.investigate.gold);
    ctx.state.addGold(gold);
    return { kind: 'found', gold };
  }
  if (what < 0.9) {
    run.loot.potions += 1;
    return { kind: 'found', potion: true };
  }
  const reward = pickKey(Object.keys(rewards), roll('reward'));
  if (!reward) return { kind: 'nothing' };
  run.loot.rewards.push(reward);
  return { kind: 'found', reward };
};

const pickKey = (keys: string[], roll: number): string | undefined => keys[Math.floor(roll * keys.length)];

/** Picks an option for the student being met. */
export const chooseMeeting = (run: RunState, ctx: RunContext, option: MeetOption): RunEvent[] => {
  const pending = run.pending;
  if (pending?.kind !== 'meeting' || !pending.options.includes(option)) return [];
  const { student } = pending;
  const events: RunEvent[] = [];
  switch (option) {
    case 'fight':
      run.pending = { kind: 'fight', enemy: { kind: 'student', student } };
      return events;
    case 'leave':
      run.pending = null;
      run.parted.push(student);
      events.push({ kind: 'left', student });
      checkVisitors(run, ctx);
      return events;
    case 'talk':
    case 'tent': {
      run.done.push(`${option}:${student}`);
      const story = ctx.data.encounters[student]?.[option];
      if (story) {
        run.pending = { kind: 'scene', scene: option, story, student };
        return events;
      }
      // no scene of their own: a stock line, and they warm to you a little
      run.pending = null;
      ctx.state.addDisposition(student, 1);
      record(run, ctx, student, option === 'talk' ? 'talked' : 'tent');
      events.push({ kind: 'talked', student });
      break;
    }
    case 'bet':
      run.pending = null;
      run.bets.push(student);
      record(run, ctx, student, 'bet');
      events.push({ kind: 'bet', student });
      break;
  }
  run.parted.push(student);
  spend(run, ctx, 1, events);
  checkVisitors(run, ctx);
  afterAction(run, ctx);
  return events;
};

/** Hidden, a student walked in: ambush them (you start with an unlock ready), or let them pass. */
export const choosePassing = (run: RunState, ctx: RunContext, ambush: boolean): RunEvent[] => {
  const pending = run.pending;
  if (pending?.kind !== 'passing') return [];
  if (ambush) {
    run.you.hidden = false;
    run.pending = { kind: 'fight', enemy: { kind: 'student', student: pending.student }, ambush: 'you' };
    return [];
  }
  run.pending = null;
  run.parted.push(pending.student);
  return [{ kind: 'passed', student: pending.student }];
};

/** After a story (a talk, a tent, a node's event): what it does, then a tick. */
export const finishScene = (run: RunState, ctx: RunContext): RunEvent[] => {
  const pending = run.pending;
  if (pending?.kind !== 'scene') return [];
  const events: RunEvent[] = [];
  run.pending = null;
  if (pending.scene === 'event' && pending.event) {
    const event = ctx.data.events[pending.event];
    run.emptied[run.you.node] = true;
    // an event can hurt, but never finish the player off
    if (event.hp) run.you.hp = Math.max(1, Math.min(run.you.maxHp, run.you.hp + event.hp));
    if (event.gold) ctx.state.addGold(event.gold);
    if (event.potions) run.loot.potions = Math.max(0, run.loot.potions + event.potions);
    events.push({ kind: 'event', hp: event.hp, gold: event.gold, potions: event.potions });
  } else if (pending.student) {
    record(run, ctx, pending.student, pending.scene === 'talk' ? 'talked' : 'tent');
    run.parted.push(pending.student);
  }
  spend(run, ctx, 1, events);
  checkVisitors(run, ctx);
  afterAction(run, ctx);
  return events;
};

/** What a fight in Battle came to: the player's HP, loot, fleeing, or the end of their royale. */
export const resolveFight = (run: RunState, ctx: RunContext, fight: FightOutcome): RunEvent[] => {
  const pending = run.pending;
  if (pending?.kind !== 'fight') return [];
  const { tuning, fauna, relics, rewards } = ctx.data;
  const { enemy } = pending;
  const events: RunEvent[] = [];
  const roll = rollOf(run);
  run.pending = null;
  run.you.hp = Math.max(0, Math.min(run.you.maxHp, Math.round(fight.hp)));
  const student = enemy.kind === 'student' ? enemy.student : undefined;

  if (fight.outcome === 'lost' || run.you.hp === 0) {
    run.injured = fight.lastBlow >= tuning.injury.lastBlow || (!!student && roll('injury') < tuning.injury.chance);
    if (student) record(run, ctx, student, 'beat-you');
    youFall(run, enemyName(enemy), events);
    afterAction(run, ctx);
    return events;
  }

  if (fight.outcome === 'fled') {
    const gold = Math.floor(ctx.state.gold * tuning.flee.goldShare);
    ctx.state.addGold(-gold);
    const hp = Math.min(run.you.hp - 1, Math.ceil(run.you.maxHp * tuning.flee.hpShare));
    run.you.hp -= Math.max(0, hp);
    run.fled += 1;
    if (student) {
      record(run, ctx, student, 'fled');
      run.parted.push(student);
    }
    const options = neighbours(run.map, run.you.node);
    const to = options[Math.floor(roll('flee') * options.length)];
    if (to) {
      run.you.node = to;
      run.known[to] = true;
      run.parted = [];
    }
    events.push({ kind: 'fled', gold, hp: Math.max(0, hp) });
  } else if (enemy.kind === 'fauna') {
    run.emptied[run.you.node] = true;
    const def = fauna[enemy.fauna];
    const gold = between(roll('fauna-gold'), def.gold);
    ctx.state.addGold(gold);
    const reward = roll('fauna-reward') < def.rewardChance ? pickKey(Object.keys(rewards), roll('reward')) : undefined;
    if (reward) run.loot.rewards.push(reward);
    events.push({ kind: 'beatFauna', gold, reward });
  } else {
    fall(run, enemy.student, 'you');
    const gold = between(roll('loot-gold'), tuning.sim.gold);
    ctx.state.addGold(gold);
    const unowned = Object.keys(relics).filter((id) => !run.loot.relics.includes(id));
    const relic = pickKey(unowned, roll('relic'));
    if (relic) run.loot.relics.push(relic);
    const reward = pickKey(Object.keys(rewards), roll('reward'));
    if (reward) run.loot.rewards.push(reward);
    record(run, ctx, enemy.student, 'beaten');
    ctx.state.addDisposition(enemy.student, tuning.beatDisposition);
    events.push({ kind: 'beatStudent', student: enemy.student, gold, relic, reward });
  }
  spend(run, ctx, 1, events);
  checkVisitors(run, ctx);
  afterAction(run, ctx);
  return events;
};

/** Who an enemy is, for `out.by`: the student, or the fauna's ID. */
const enemyName = (enemy: Enemy): string => (enemy.kind === 'student' ? enemy.student : enemy.fauna);

/** Takes the oldest notice off the queue, once the player has read it. */
export const dismissNotice = (run: RunState): void => {
  run.notices.shift();
};
