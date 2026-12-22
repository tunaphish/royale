/**
 * Battle tuning, as plain data: stances, casts and Stagger, fought over the
 * enemy's HP bars (`docs/living/battle.md`). Shapes and what every field
 * means: `model/battle/types.ts`. Angles are degrees clockwise from the top
 * of the ring; speeds are degrees per second; times are ms.
 */
import { ENEMY_TECHNIQUES } from './enemies/techniques';
import type { ActionDef, Loadout, PassiveDef, PlayerTuning, ZoneDef } from '../model/battle/types';

/**
 * The battle's version. Bump the patch number with every change to the battle
 * (the minor for a restructuring) and add its notes to `docs/living/battle-changelog.md`.
 */
export const BATTLE_VERSION = '0.31.0';

/** The patch notes, rendered on GitHub; the main menu links to them. */
export const PATCH_NOTES_URL = 'https://github.com/tunaphish/royale/blob/main/docs/living/battle-changelog.md';

/**
 * The player's side: three stances of four slots, each stance with its own
 * ATB bar. HP carries across every HP bar, and nothing heals between them (a
 * duel week's HP is the run's).
 */
export const PLAYER: PlayerTuning = {
  health: 60,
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
  // each stance is better at its own job (`OPENING_LOADOUT`): 1, the buffer, evades to keep its casts; 2, the staggerer,
  // casts Magic (8s → 6s); 3, the attacker, is for the Stagger (×3 → ×4)
  passives: [
    { description: 'Evades cost half.', evadeCost: 0.5 },
    { description: 'Magic channels 33% faster.', magicSpeed: 4 / 3 },
    { description: 'Staggered enemies take 4 times the damage, not 3.', staggerTakes: 4 },
  ],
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

/** The player's HP: a duel week's run starts with it. */
export const PLAYER_HEALTH = PLAYER.health;

/**
 * The basics, by ID: always on offer for any slot, whatever the player owns,
 * and never dealt as finds. The starting kit is all of them (`OPENING_LOADOUT`).
 */
export const BASICS: Record<string, ActionDef> = {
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
};

/**
 * The actions the player finds, by ID: what a duel week deals as cards, and
 * owns once picked. Any action goes in any slot of any stance.
 */
export const TECHNIQUES: Record<string, ActionDef> = {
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

/** Every action, by ID: the basics and the finds. */
export const ACTIONS: Record<string, ActionDef> = { ...BASICS, ...TECHNIQUES };

/**
 * Player passives, by ID. Off in fights for now; the duel week still deals
 * them as cards.
 */
export const PASSIVES: Record<string, PassiveDef> = {
  'iron-skin': { name: 'Iron Skin', icon: '🪨', description: 'Blows that hurt you do 2 less.', effect: { kind: 'armor', reduction: 2 } },
  'quick-hands': { name: 'Quick Hands', icon: '⚡', description: 'Your ATB refills 20% faster.', effect: { kind: 'refill', multiplier: 1.2 } },
  focus: { name: 'Focus', icon: '🎯', description: 'Crit bands are twice as wide, on openings and attacks.', effect: { kind: 'focus', multiplier: 2 } },
  'second-wind': { name: 'Second Wind', icon: '🌬️', description: '8 HP back at the start of every round after the first.', effect: { kind: 'second-wind', heal: 8 } },
};

/**
 * The starting kit, a theme a stance: the first buffs (and evades to keep
 * its casts), the second staggers (two Magics at once), the third attacks,
 * and is the all-rounder: the one to be in when the enemy staggers.
 */
export const OPENING_LOADOUT: Loadout = {
  stances: [
    ['buff', 'haste', 'block', 'evade'],
    ['magic', 'magic', 'evade', null],
    ['attack', 'magic', 'evade', 'block'],
  ],
};

/** A test fight's loadout (the main menu's Battle): the starting kit. */
export const TEST_LOADOUT: Loadout = { stances: OPENING_LOADOUT.stances.map((stance) => [...stance]) };

/** Everything a fight (`Match`) reads: the data above. */
export const MATCH_CONTENT = {
  player: PLAYER,
  zones: ZONES,
  actions: ACTIONS,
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
