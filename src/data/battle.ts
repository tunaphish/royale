/**
 * Battle tuning, as plain data: the escalating duel, fought in rounds
 * (`docs/living/battle.md`). Shapes and what every field means:
 * `model/battle/types.ts`. Angles are degrees clockwise from the top of the
 * ring; speeds are degrees per second; times are ms.
 */
import { ENEMY_TECHNIQUES } from './enemies/techniques';
import type { Loadout, PassiveDef, PlayerTuning, TechniqueDef, ZoneDef } from '../model/battle/types';

/**
 * The battle's version. Bump the patch number with every change to the battle
 * (the minor for a restructuring) and add its notes to `docs/living/battle-changelog.md`.
 */
export const BATTLE_VERSION = '0.18.4';

/** The patch notes, rendered on GitHub; the main menu links to them. */
export const PATCH_NOTES_URL = 'https://github.com/tunaphish/royale/blob/main/docs/living/battle-changelog.md';

/**
 * The player's side: the button does what the active on it does (with
 * nothing on it, a tap evades and a hold blocks), and every active is paid for from one ATB bar. HP carries across every round, and nothing heals
 * between rounds (a duel week's HP is the run's). Mana fields techniques: each
 * round's income is added, the loadout's cost is spent when the round starts,
 * and the rest carries over.
 */
export const PLAYER: PlayerTuning = {
  health: 60,
  indicatorSpeed: 160,
  holdMs: 150,
  // the crit zone at the centre of every enemy hit: an answer there is a crit
  attackCritWidth: 3,
  income: [6, 7, 8],
  // 3 bars, one every 2.8s: a full bar in 8.4s, refilling all the time
  atb: { bars: 3, refillMs: 2800 },
  // the empty button's tap, while an enemy hit's arc is on the ring: half a bar, dodging or missing
  evade: { atb: 0.5 },
  // the empty button held: free to raise, a bar a second held, and a 24th of a bar for every point of a blow it blocks
  // (Grip Jab's 6: a quarter; each of Dual Strike's 12: half)
  block: { atbPerDamage: 1 / 24, atbPerSecond: 1 },
};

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
 * Every player active, by ID: what the player fields from before each round
 * (every one in a test fight, what they own in a duel week). The player puts
 * each in a slot. Tapping one's slot puts it on the button for its uses. Two
 * prices: `cost`, mana to field it for a round, and `atb`, bars of the ATB
 * bar its first use takes in the round (a hold drains `atbPerSecond` more
 * while it's held). The stronger, the more of both.
 */
export const TECHNIQUES: Record<string, TechniqueDef> = {
  'triple-strike': {
    // three taps, paid for on the first: each a light blow on a zone
    name: 'Triple Strike',
    description: 'Three taps, each a light blow.',
    cost: 2,
    atb: 2,
    uses: { kind: 'taps', count: 3 },
    tap: { kind: 'blow', blow: { damage: 6, critDamage: 12 } },
  },
  flurry: {
    // land it on an open zone and the indicator slows; every tap until it leaves the zone hits again
    name: 'Flurry',
    description: "Hit an opening and the ring slows: every tap while it's over that opening hits again.",
    cost: 3,
    atb: 2,
    uses: { kind: 'zone', indicatorSpeed: 30 },
    tap: { kind: 'blow', blow: { damage: 5, critDamage: 9 } },
  },
  deathblow: {
    // crits only, hard; the indicator slows down to give a crit band a chance
    name: 'Deathblow',
    description: 'Hits only on a crit band, but hard. The ring slows to help.',
    cost: 2,
    atb: 2,
    uses: { kind: 'once' },
    indicatorSpeed: 80,
    tap: { kind: 'blow', blow: { damage: 0, critDamage: 42, critOnly: true } },
  },
  sweep: {
    // clears every attack on the ring: the strongest answer, a whole bar
    name: 'Sweep',
    description: 'Tap to clear every attack on the ring.',
    cost: 4,
    atb: 3,
    uses: { kind: 'once' },
    tap: { kind: 'answer', all: true, refund: 'never', look: 'sweep' },
  },
  riposte: {
    // a guard that takes half, and strikes back at the opening nearest each blow blocked, for its damage
    name: 'Riposte',
    description: 'Hold to guard for up to 2 seconds: blows take half, and each strikes back.',
    cost: 3,
    atb: 2,
    atbPerSecond: 0.5,
    uses: { kind: 'once' },
    hold: { kind: 'guard', takes: 0.5, maxMs: 2000, counter: true },
  },
  charge: {
    // offence: a big blow, building exponentially over 3.5s (barely anything at first, steep
    // at the end), the indicator speeding up the same way, so a big one is hard to aim
    name: 'Charge',
    description: 'Hold to charge, let go to strike: the longer the hold, the harder the blow. The ring speeds up as it builds.',
    cost: 3,
    atb: 1,
    atbPerSecond: 0.5,
    uses: { kind: 'once' },
    hold: { kind: 'charge', chargeMs: 3500, damage: 5, maxDamage: 30, critBonus: 8, maxIndicatorSpeed: 360 },
  },
  parry: {
    // defence: the indicator spins faster; cancels any attack, and a parry that lands gives its ATB back.
    // A miss is dear
    name: 'Parry',
    description: 'Tap inside an attack to cancel it. Free if it lands; a miss is dear.',
    cost: 3,
    atb: 2,
    uses: { kind: 'once' },
    indicatorSpeed: 280,
    tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' },
  },
  sprint: {
    // nothing to start, then a bar a second while it's held
    name: 'Sprint',
    description: 'Hold to spin the ring much faster. It drains your ATB while held.',
    cost: 1,
    atb: 0,
    atbPerSecond: 1,
    uses: { kind: 'once' },
    hold: { kind: 'sprint', indicatorSpeed: 300 },
  },
};

/**
 * Every player passive, by ID: always on while it's in the loadout, shown
 * beside the action button. Fielded like actives, for their `cost`, before each round.
 */
export const PASSIVES: Record<string, PassiveDef> = {
  'iron-skin': {
    name: 'Iron Skin', icon: '🪨',
    description: 'Blows that hurt you do 2 less.',
    cost: 2,
    effect: { kind: 'armor', reduction: 2 },
  },
  'quick-hands': {
    name: 'Quick Hands', icon: '⚡',
    description: 'Your ATB refills 20% faster.',
    cost: 3,
    effect: { kind: 'refill', multiplier: 1.2 },
  },
  focus: {
    name: 'Focus', icon: '🎯',
    description: 'Crit bands are twice as wide, on openings and attacks.',
    cost: 2,
    effect: { kind: 'focus', multiplier: 2 },
  },
  'second-wind': {
    name: 'Second Wind', icon: '🌬️',
    description: '8 HP back at the start of every round after the first.',
    cost: 2,
    effect: { kind: 'second-wind', heal: 8 },
  },
};

/**
 * The basics, by ID: free (no mana), always on offer whatever the player
 * owns. Attack and Sunder fill a slot each to start; anything can replace them.
 * Evade and Block are the empty button (`PLAYER.evade`, `PLAYER.block`).
 * Kept apart from `TECHNIQUES` so a duel week never offers them as finds.
 */
export const BASICS: Record<string, TechniqueDef> = {
  attack: {
    name: 'Attack',
    description: 'A light blow.',
    cost: 0,
    atb: 1,
    uses: { kind: 'once' },
    tap: { kind: 'blow', blow: { damage: 8, critDamage: 15 } },
  },
  sunder: {
    // magic, the player's: cast in its slot over 4s (longer than the knight's rests, so it's defended through a
    // string), paid for as it starts; then on the button, aimed like a blow: on a zone it breaks the plate there and
    // deals an Attack's damage straight to her HP (past plate and armor); off every zone, a miss. Inside a cast it
    // interrupts it, as a blow does. Losing HP breaks it
    name: 'Sunder',
    description: 'A spell: tap to cast it, then strike an opening with it to break its plate. Losing HP breaks it.',
    cost: 0,
    atb: 1,
    cast: { ms: 4000 },
    uses: { kind: 'once' },
    tap: { kind: 'sunder', damage: 8, critDamage: 15 },
  },
};

/** What the first round's preparing starts on: Attack and Sunder, two slots empty. Each round after starts on the last one's loadout. */
export const OPENING_LOADOUT: Loadout = {
  actives: ['attack', 'sunder', null, null],
  passives: [],
};

/** Everything a fight (`Match`) reads: the data above. */
export const MATCH_CONTENT = {
  player: PLAYER,
  zones: ZONES,
  techniques: TECHNIQUES,
  basics: BASICS,
  passives: PASSIVES,
  enemyTechniques: ENEMY_TECHNIQUES,
  opening: OPENING_LOADOUT,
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
  parry: 110,
  evade: 30,
  /** A cast interrupted. */
  interrupt: 110,
  /** The player's spell broken by losing HP. */
  fizzle: 80,
  /** Sunder breaking the enemy's plate. */
  sunder: 140,
  sweep: 140,
  hurt: 80,
  blocked: 40,
  /** A crit on a draw: the enemy staggered. */
  stagger: 160,
  /** Overspent: locked out. */
  overspent: 120,
};
