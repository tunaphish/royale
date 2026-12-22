/**
 * Battle tuning, as plain data: stances, casts and Stagger, fought over the
 * enemy's HP bars (`docs/living/battle.md`). Shapes and what every field
 * means: `model/battle/types.ts`. Angles are degrees clockwise from the top
 * of the ring; speeds are degrees per second; times are ms.
 */
import { ENEMY_TECHNIQUES } from './enemies/techniques';
import type { ActionDef, InjuryDef, Loadout, PlayerTuning, StanceDef, ZoneDef } from '../model/battle/types';

/**
 * The battle's version. Bump the patch number with every change to the battle
 * (the minor for a restructuring) and add its notes to `docs/living/battle-changelog.md`.
 */
export const BATTLE_VERSION = '0.33.0';

/** The patch notes, rendered on GitHub; the main menu links to them. */
export const PATCH_NOTES_URL = 'https://github.com/tunaphish/royale/blob/main/docs/living/battle-changelog.md';

/**
 * The player's side: three stances of four slots, each stance with its own
 * ATB bar. HP carries across every HP bar, and nothing heals between them (a
 * duel week's HP is the run's).
 */
export const PLAYER: PlayerTuning = {
  health: 100,
  indicatorSpeed: 160,
  // the crit zone at the centre of every enemy hit: an evade there is a crit
  attackCritWidth: 3,
  // each stance: 6 bars, one back every 6s (a slow trickle), twice as fast while it isn't the active one: spend a stance
  // down, then switch while it comes back. As every HP bar starts, every stance has 3
  atb: { bars: 6, refillMs: 6000, inactiveRate: 2, opening: 3 },
  // overspend a stance and every blow that hurts does double until it's back to empty
  exhaustedTakes: 2,
  // 6 off every blow while Block's held: all of Grip Jab, half of Longsword Cut
  block: { reduction: 6 },
  // the damage that breaks a cast, on either side, unless it sets its own: one Longsword Cut breaks the player's (the knight's casts set theirs)
  castThreshold: 12,
};

/**
 * The named stances, by ID: one of the player's three can be one, whatever
 * is in its slots. The three they start with are plain; a duel week opens on a pick of these.
 */
export const STANCES: Record<string, StanceDef> = {
  counter: { name: 'Counter', description: 'After you block a hit, your next attack to land does double.', counter: 2 },
  flow: { name: 'Flow', description: 'A crit evade gives back 1 bar.', critEvadeAtb: 1 },
  reckless: { name: 'Reckless', description: 'You deal 50% more damage, and take 50% more.', deals: 1.5, takes: 1.5 },
  swift: { name: 'Swift', description: 'Evades cost half.', evadeCost: 0.5 },
  arcane: { name: 'Arcane', description: 'Magic channels 33% faster.', magicSpeed: 4 / 3 },
  execution: { name: 'Execution', description: 'Staggered enemies take 4 times the damage, not 3.', staggerTakes: 4 },
};

/**
 * Injuries, by ID: each sits in a slot of a stance (what's in the slot can't
 * be used), and weakens that stance only. A duel week's events give them.
 */
export const INJURIES: Record<string, InjuryDef> = {
  rib: { name: 'Cracked Rib', description: 'You take 20% more damage in this stance.', takes: 1.2 },
  grip: { name: 'Torn Grip', description: 'You deal 20% less damage in this stance.', deals: 0.8 },
  ankle: { name: 'Sprained Ankle', description: "This stance's ATB refills 25% slower.", refill: 0.75 },
  forearm: { name: 'Bruised Forearm', description: 'Block takes half as much off in this stance.', block: 0.5 },
  nerves: { name: 'Shaken Nerves', description: 'Channels take a third longer in this stance.', channel: 4 / 3 },
  concussion: { name: 'Concussion', description: 'The indicator spins 20% faster in this stance.', indicator: 1.2 },
};

/** Stagger: the enemy with nothing left built on the ring stops for `ms` (its own `staggerMs` if it has one), taking `takes` times the damage. */
export const STAGGER = { ms: 5000, takes: 3 };

/** Every enemy cast takes at least this many full turns of the indicator, at its plain speed, to land (checked at Boot): time to get to it more than once. */
export const CAST_LOOPS = 2;

/** The enemy's four hit zones, at the ring's diagonals, each with a small crit band at its centre. */
export const ZONES: ZoneDef[] = [
  { offset: 45, width: 22, critWidth: 3 },
  { offset: 135, width: 22, critWidth: 3 },
  { offset: 225, width: 22, critWidth: 3 },
  { offset: 315, width: 22, critWidth: 3 },
];

/**
 * How long every enemy action (an attack, a stance, a rest) is
 * announced at the top of the stage before it starts: the same for every
 * enemy, so the player always has the same time to react.
 */
export const ANNOUNCE_MS = 1000;

/**
 * How a pattern's arcs come out on the ring, for feel, not balance: one
 * every `ARC_APPEAR_MS`, in the order they'll land, each growing out over
 * `ARC_GROW_MS` (so they overlap). Its countdown starts once the last is out.
 */
export const ARC_APPEAR_MS = 120;
export const ARC_GROW_MS = 250;

/** Every action as it's found, by ID. A duel week deals them as cards, the same one again and again: each fills one slot. */
const BASE_ACTIONS: Record<string, ActionDef> = {
  attack: {
    name: 'Attack',
    description: 'A light blow.',
    atb: 1,
    use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 4, critDamage: 8 } } },
  },
  evade: {
    // tapped inside an enemy hit's arc it dodges that hit; anywhere else a miss
    name: 'Evade',
    description: "Tap inside an attack's arc to dodge it.",
    atb: 1,
    use: { kind: 'tap', tap: { kind: 'evade' } },
  },
  block: {
    // free to raise, a bar a second held: 6 off every blow (`PLAYER.block`)
    name: 'Block',
    description: 'Hold to take 6 off every blow: jabs do nothing, big ones still hurt. Your casts only feel what gets through.',
    atb: 0,
    atbPerSecond: 1,
    use: { kind: 'hold', hold: { kind: 'block' } },
  },
  magic: {
    // channelled over 8s (lost if the stance is switched), then fired where the indicator is: never misses, never crits, straight
    // to the enemy's HP past plate and armor, breaking what the enemy built where it lands
    name: 'Magic',
    description: 'Tap to channel, tap again to fire. It always hurts, and breaks what the enemy built where it lands.',
    atb: 1,
    use: { kind: 'magic', channelMs: 8000, damage: 4 },
  },
  buff: {
    // a Technique: channelled over 5s, then up until the enemy's Magic disables it
    name: 'Buff',
    description: 'Tap to channel. Once it\'s up, you deal a third more damage until enemy magic takes it.',
    atb: 2,
    use: { kind: 'technique', channelMs: 5000, effect: { kind: 'damage', multiplier: 1.33 } },
  },
  haste: {
    // a Technique: every stance's bar refills half as fast again
    name: 'Haste',
    description: "Tap to channel. Once it's up, all three stances' ATB refills 50% faster until enemy magic takes it.",
    atb: 1,
    use: { kind: 'technique', channelMs: 5000, effect: { kind: 'haste', multiplier: 1.5 } },
  },
  deathblow: {
    // tap to ready (the indicator slows), tap again to strike: crits only, hard
    name: 'Deathblow',
    description: 'Tap to ready it and slow the ring, tap again to strike. Hits only on a crit band, but hard.',
    atb: 2,
    use: { kind: 'ready', blow: { damage: 0, critDamage: 21, critOnly: true }, indicatorSpeed: 80 },
  },
  charge: {
    // offence: a big blow, building exponentially over 3.5s (barely anything at first, steep at the end), the
    // indicator speeding up the same way, so a big one is hard to aim
    name: 'Charge',
    description: 'Hold to charge, let go to strike: the longer the hold, the harder the blow. The ring speeds up as it builds.',
    atb: 1,
    atbPerSecond: 0.5,
    use: { kind: 'hold', hold: { kind: 'charge', chargeMs: 3500, damage: 3, maxDamage: 15, critBonus: 4, maxIndicatorSpeed: 360 } },
  },
  sprint: {
    // nothing to start, then a bar a second while it's held
    name: 'Sprint',
    description: 'Hold to spin the ring much faster. It drains your ATB while held.',
    atb: 0,
    atbPerSecond: 1,
    use: { kind: 'hold', hold: { kind: 'sprint', indicatorSpeed: 300 } },
  },
};

/** Each action upgraded, by the ID of the one it was: mostly bigger numbers, so there's nothing new to learn. */
const UPGRADES: Record<string, Pick<ActionDef, 'description' | 'use'> & Partial<ActionDef>> = {
  attack: { description: 'A blow, half as hard again.', use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 6, critDamage: 12 } } } },
  evade: { description: "Tap inside an attack's arc to dodge it, and get a quarter bar back.", use: { kind: 'tap', tap: { kind: 'evade', refund: 0.25 } } },
  block: { description: 'Hold to take 9 off every blow. Your casts only feel what gets through.', use: { kind: 'hold', hold: { kind: 'block', reduction: 9 } } },
  magic: { description: 'Magic that channels in 6s, not 8.', use: { kind: 'magic', channelMs: 6000, damage: 4 } },
  buff: { description: "Once it's up, you deal half as much damage again until enemy magic takes it.", use: { kind: 'technique', channelMs: 5000, effect: { kind: 'damage', multiplier: 1.5 } } },
  haste: { description: "Once it's up, all three stances' ATB refills 75% faster until enemy magic takes it.", use: { kind: 'technique', channelMs: 5000, effect: { kind: 'haste', multiplier: 1.75 } } },
  deathblow: { description: 'Tap to ready it, tap again to strike. Hits only on a crit band, a third harder.', use: { kind: 'ready', blow: { damage: 0, critDamage: 28, critOnly: true }, indicatorSpeed: 80 } },
  charge: { description: 'Hold to charge, let go to strike: a full one hits a third harder.', use: { kind: 'hold', hold: { kind: 'charge', chargeMs: 3500, damage: 3, maxDamage: 20, critBonus: 4, maxIndicatorSpeed: 360 } } },
  sprint: { description: 'Hold to spin the ring much faster, for half the ATB.', atbPerSecond: 0.5, use: { kind: 'hold', hold: { kind: 'sprint', indicatorSpeed: 300 } } },
};

/** The ID of an action upgraded. */
export const upgradedId = (id: string): string => `${id}+`;

/** Every action, by ID: as found (`attack`), and upgraded (`attack+`, "Attack+"). */
export const ACTIONS: Record<string, ActionDef> = {
  ...BASE_ACTIONS,
  ...Object.fromEntries(Object.entries(UPGRADES).map(([id, upgrade]) =>
    [upgradedId(id), { ...BASE_ACTIONS[id], ...upgrade, name: `${BASE_ACTIONS[id].name}+` }])),
};

/**
 * The starting kit: three plain stances, two actions each. An action in more
 * than one sits in the same slot in each (Block bottom left, Evade bottom
 * right; slots go left to right, top row first), so a thumb learns one place for it.
 */
export const OPENING_LOADOUT: Loadout = {
  stances: [
    ['attack', null, 'block', null],
    ['magic', null, null, 'evade'],
    ['buff', null, null, 'evade'],
  ],
};

/** A test fight's loadout (the main menu's Battle): the starting kit. */
export const TEST_LOADOUT: Loadout = { stances: OPENING_LOADOUT.stances.map((stance) => [...stance]) };

/** Everything a fight (`Match`) reads: the data above. */
export const MATCH_CONTENT = {
  player: PLAYER,
  zones: ZONES,
  actions: ACTIONS,
  stances: STANCES,
  injuries: INJURIES,
  enemyTechniques: ENEMY_TECHNIQUES,
};

/**
 * Hit-stop: how long the battle freezes, in ms, when each kind of moment
 * happens. Timing, not a look: the indicator stops, so the next tap is
 * judged where the player saw it. The scene applies it; `battleLook.ts` says
 * how each moment looks.
 */
export const HIT_STOP_MS = {
  hit: 45,
  crit: 120,
  charged: 160,
  evade: 30,
  /** A cast interrupted. */
  interrupt: 110,
  /** A blow on a cast's arc, short of its threshold. */
  castHit: 50,
  /** A cast's ward broken (the cast goes on). */
  wardBreak: 70,
  /** The player's cast broken. */
  fizzle: 80,
  /** Magic landing. */
  magic: 140,
  hurt: 80,
  blocked: 40,
  /** A crit evade on a draw: the enemy dazed. */
  daze: 160,
  /** The enemy staggered. */
  stagger: 240,
  /** Overspent: a stance exhausted. */
  exhausted: 120,
};
