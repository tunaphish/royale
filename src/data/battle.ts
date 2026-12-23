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
export const BATTLE_VERSION = '0.36.18';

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
  disrupt: {
    // for casts: barely a blow, but it counts for 8 toward a cast's threshold, always (two Attacks): one stops all but Meteor
    name: 'Disrupt',
    description: 'A weak blow that counts for 8 toward stopping a cast.',
    atb: 1,
    use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 2, critDamage: 4, castDamage: 8 } } },
  },
  cadence: {
    // a lap of the four zones, each twice the last: 30 for 4 bars against Attack's 16, if none is missed
    name: 'Cadence',
    description: 'A blow that doubles for each zone you hit in a row: 2, 4, 8, 16. Miss or skip one and it starts over.',
    atb: 1,
    use: { kind: 'tap', tap: { kind: 'cadence', damage: [2, 4, 8, 16], critBonus: 4 } },
  },
  conduit: {
    // attacking to cast: half of Attack, but three that land bring Quake from 12s to 6
    name: 'Conduit',
    description: "A weak blow. If it lands, everything you're channelling is 2s further along.",
    atb: 1,
    use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 2, critDamage: 4, quickens: 2000 } } },
  },
  crack: {
    // the one blow that breaks what the enemy built: no channel, but it takes a crit band (3°, 9° with Keen Edge)
    name: 'Crack',
    description: 'A light blow. On a crit, it also breaks the nearest thing the enemy built.',
    atb: 2,
    use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 4, critDamage: 8, cracks: true } } },
  },
  burnout: {
    // Techniques cashed in, before enemy Magic takes them or into a Stagger (18 each); a miss loses them all the same
    name: 'Burnout',
    description: 'Uses up every Technique you have up, for 6 damage each. They are gone even if you miss.',
    atb: 1,
    use: { kind: 'tap', tap: { kind: 'burnout', damage: 6, critDamage: 9 } },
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
  absorb: {
    // half of Block, but each hit is worth a bar: health for ATB, best against many small blows
    name: 'Absorb',
    description: 'Hold to take 3 off every blow, and get 1 bar back for each that hits you.',
    atb: 0,
    atbPerSecond: 1,
    use: { kind: 'hold', hold: { kind: 'block', reduction: 3, gives: 1 } },
  },
  magic: {
    // channelled over 8s (lost if the stance is switched), then fired where the indicator is: never misses, never crits, straight
    // to the enemy's HP past plate and armor, breaking what the enemy built where it lands
    name: 'Magic',
    description: 'Tap to channel, tap again to fire. It always hurts, and breaks what the enemy built where it lands.',
    atb: 1,
    use: { kind: 'magic', channelMs: 8000, damage: 4 },
  },
  pin: {
    // Magic to break the last thing with: a Stagger of 8s, not 5
    name: 'Pin',
    description: "Magic. If it's what staggers the enemy, the Stagger lasts 3s longer.",
    atb: 2,
    use: { kind: 'magic', channelMs: 8000, damage: 4, staggerMs: 3000 },
  },
  ward: {
    // 5s: started as Meteor's announced (6.7s before it lands), it's up in time. It goes up by itself, not fired
    name: 'Ward',
    description: 'Tap to channel. Once it\'s up, the next hit that would hurt does nothing, enemy magic too. Lost if you switch stance.',
    atb: 2,
    use: { kind: 'magic', channelMs: 5000, damage: 0, wards: true },
  },
  quake: {
    // a Stagger from one slot, whatever the enemy has built, against three Magics at once in three: 12s for one hit to spoil
    name: 'Quake',
    description: 'Magic that takes long to channel, and breaks everything the enemy built at once.',
    atb: 3,
    use: { kind: 'magic', channelMs: 12000, damage: 4, breaks: 'all' },
  },
  comet: {
    // for a Stagger: channelled with what brings it, then fired into it for 42
    name: 'Comet',
    description: 'Magic that hits hard, and breaks nothing. Hold it for when the enemy staggers.',
    atb: 3,
    use: { kind: 'magic', channelMs: 10000, damage: 14, breaks: 'nothing' },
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
  decoy: {
    // a Technique to lose: it keeps the rest up, and draws out the Magic enemies only cast at a player with one up
    name: 'Decoy',
    description: 'Tap to channel. Enemy magic takes it before any other Technique.',
    atb: 1,
    use: { kind: 'technique', channelMs: 3000, effect: { kind: 'decoy' } },
  },
  'keen-edge': {
    // 3° bands to 9°: 19ms of the indicator's turn to 56ms, 112ms with Deathblow readied
    name: 'Keen Edge',
    description: "Tap to channel. Once it's up, every crit band is three times as wide until enemy magic takes it, on attacks you evade too.",
    atb: 3,
    use: { kind: 'technique', channelMs: 5000, effect: { kind: 'crits', multiplier: 3 } },
  },
  thorns: {
    // the thief's wire, the player's way: 6 for a string of three, best behind Block
    name: 'Thorns',
    description: "Tap to channel. Once it's up, every hit that lands on you, blocked or not, does 2 back until enemy magic takes it.",
    atb: 2,
    use: { kind: 'technique', channelMs: 5000, effect: { kind: 'thorns', damage: 2 } },
  },
  poison: {
    // damage that needs no hands: worth it in a long fight spent defending or channelling
    name: 'Poison',
    description: "Tap to channel. Once it's up, the enemy loses 1 HP every 3s until enemy magic takes it.",
    atb: 2,
    use: { kind: 'technique', channelMs: 5000, effect: { kind: 'poison', damage: 1, everyMs: 3000 } },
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
    // nothing to start, then a bar a second while it's held; a dodge as it's let go costs what Evade does, only if there is one
    name: 'Sprint',
    description: "Hold to spin the ring much faster, draining your ATB. Let go inside an attack's arc to dodge it, for 1 bar.",
    atb: 0,
    atbPerSecond: 1,
    use: { kind: 'hold', hold: { kind: 'sprint', indicatorSpeed: 300, evadeAtb: 1 } },
  },
};

/** Each action upgraded, by the ID of the one it was: mostly bigger numbers, so there's nothing new to learn. */
const UPGRADES: Record<string, Pick<ActionDef, 'description' | 'use'> & Partial<ActionDef>> = {
  attack: { description: 'A blow, half as hard again.', use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 6, critDamage: 12 } } } },
  disrupt: { description: 'A weak blow that counts for 12 toward stopping a cast.', use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 2, critDamage: 4, castDamage: 12 } } } },
  cadence: { description: 'A blow that doubles for each zone you hit in a row: 3, 6, 12, 24. Miss or skip one and it starts over.', use: { kind: 'tap', tap: { kind: 'cadence', damage: [3, 6, 12, 24], critBonus: 6 } } },
  conduit: { description: "A weak blow. If it lands, everything you're channelling is 3s further along.", use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 2, critDamage: 4, quickens: 3000 } } } },
  crack: { description: 'A blow twice as hard. On a crit, it also breaks the nearest thing the enemy built.', use: { kind: 'tap', tap: { kind: 'blow', blow: { damage: 8, critDamage: 16, cracks: true } } } },
  burnout: { description: 'Uses up every Technique you have up, for 9 damage each. They are gone even if you miss.', use: { kind: 'tap', tap: { kind: 'burnout', damage: 9, critDamage: 13 } } },
  evade: { description: "Tap inside an attack's arc to dodge it, and get a quarter bar back.", use: { kind: 'tap', tap: { kind: 'evade', refund: 0.25 } } },
  block: { description: 'Hold to take 9 off every blow. Your casts only feel what gets through.', use: { kind: 'hold', hold: { kind: 'block', reduction: 9 } } },
  absorb: { description: 'Hold to take 5 off every blow, and get 1 bar back for each that hits you.', use: { kind: 'hold', hold: { kind: 'block', reduction: 5, gives: 1 } } },
  magic: { description: 'Magic that channels in 6s, not 8.', use: { kind: 'magic', channelMs: 6000, damage: 4 } },
  pin: { description: "Magic. If it's what staggers the enemy, the Stagger lasts 5s longer.", use: { kind: 'magic', channelMs: 8000, damage: 4, staggerMs: 5000 } },
  ward: { description: 'Channels in 3s, not 5. The next hit that would hurt does nothing, enemy magic too. Lost if you switch stance.', use: { kind: 'magic', channelMs: 3000, damage: 0, wards: true } },
  quake: { description: 'Magic that breaks everything the enemy built at once. Channels in 9s, not 12.', use: { kind: 'magic', channelMs: 9000, damage: 4, breaks: 'all' } },
  comet: { description: 'Magic that hits a third harder, and breaks nothing. Hold it for when the enemy staggers.', use: { kind: 'magic', channelMs: 10000, damage: 19, breaks: 'nothing' } },
  decoy: { description: 'Channels in 1.5s, not 3. Enemy magic takes it before any other Technique.', use: { kind: 'technique', channelMs: 1500, effect: { kind: 'decoy' } } },
  'keen-edge': { description: "Once it's up, every crit band is five times as wide until enemy magic takes it, on attacks you evade too.", use: { kind: 'technique', channelMs: 5000, effect: { kind: 'crits', multiplier: 5 } } },
  thorns: { description: "Once it's up, every hit that lands on you, blocked or not, does 3 back until enemy magic takes it.", use: { kind: 'technique', channelMs: 5000, effect: { kind: 'thorns', damage: 3 } } },
  poison: { description: "Once it's up, the enemy loses 1 HP every 2s until enemy magic takes it.", use: { kind: 'technique', channelMs: 5000, effect: { kind: 'poison', damage: 1, everyMs: 2000 } } },
  buff: { description: "Once it's up, you deal half as much damage again until enemy magic takes it.", use: { kind: 'technique', channelMs: 5000, effect: { kind: 'damage', multiplier: 1.5 } } },
  haste: { description: "Once it's up, all three stances' ATB refills 75% faster until enemy magic takes it.", use: { kind: 'technique', channelMs: 5000, effect: { kind: 'haste', multiplier: 1.75 } } },
  deathblow: { description: 'Tap to ready it, tap again to strike. Hits only on a crit band, a third harder.', use: { kind: 'ready', blow: { damage: 0, critDamage: 28, critOnly: true }, indicatorSpeed: 80 } },
  charge: { description: 'Hold to charge, let go to strike: a full one hits a third harder.', use: { kind: 'hold', hold: { kind: 'charge', chargeMs: 3500, damage: 3, maxDamage: 20, critBonus: 4, maxIndicatorSpeed: 360 } } },
  sprint: { description: "Hold to spin the ring much faster, for half the ATB. Let go inside an attack's arc to dodge it, for 1 bar.", atbPerSecond: 0.5, use: { kind: 'hold', hold: { kind: 'sprint', indicatorSpeed: 300, evadeAtb: 1 } } },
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

/** A test fight's loadout (the main menu's Battle): the starting kit where it always is, its empty slots filled with actions to try: the newest, and Charge for its lens and impact frame. */
export const TEST_LOADOUT: Loadout = {
  stances: [
    ['attack', 'charge', 'block', 'burnout'],
    ['magic', 'conduit', 'quake', 'evade'],
    ['buff', 'poison', 'keen-edge', 'evade'],
  ],
};

/** Everything a fight (`Match`) reads: the data above. */
export const MATCH_CONTENT = {
  player: PLAYER,
  zones: ZONES,
  actions: ACTIONS,
  stances: STANCES,
  injuries: INJURIES,
  enemyTechniques: ENEMY_TECHNIQUES,
};

/** A blow or Magic of the player's that does this much is a big one: it gets an impact frame, and freezes the fight for it. */
export const BIG_BLOW = 12;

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
  /** At least this for a big one (`BIG_BLOW`): as long as its impact frame, so nothing moves unseen. */
  big: 160,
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
