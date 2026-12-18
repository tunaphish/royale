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
export const BATTLE_VERSION = '0.11.0';

/** The patch notes, rendered on GitHub; the main menu links to them. */
export const PATCH_NOTES_URL = 'https://github.com/tunaphish/royale/blob/main/docs/living/battle-changelog.md';

/**
 * The player's side: the button does what the active on it does (with
 * nothing on it, held, it blocks), and every active is paid for from one ATB bar. HP carries across every round, and nothing heals
 * between rounds (a duel week's HP is the run's). Mana fields techniques: each
 * round's income is added, the loadout's cost is spent when the round starts,
 * and the rest carries over.
 */
export const PLAYER: PlayerTuning = {
  health: 60,
  indicatorSpeed: 120,
  holdMs: 150,
  // the crit zone at the centre of every enemy hit: a clash there spills nothing
  attackCritWidth: 3,
  income: [6, 7, 8],
  // 3 bars, one every 2.5s: a full bar in 7.5s
  atb: { bars: 3, refillMs: 2500 },
  // blocking a blow costs its damage / 20 in bars: a 10 jab half a bar, a 30 cleave a bar and a half
  blockAtbPerDamage: 0.05,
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
    // three taps, paid for on the first: each a light blow on a zone, or a clash at three times its damage
    name: 'Triple Strike',
    description: 'Three taps, each a light blow, or a clash at triple strength inside an attack.',
    cost: 2,
    atb: 1.5,
    uses: { kind: 'taps', count: 3 },
    tap: { kind: 'blow', blow: { damage: 4, critDamage: 8, clashFactor: 3 } },
  },
  flurry: {
    // land it on an open zone and the indicator slows; every tap until it leaves the zone hits again
    name: 'Flurry',
    description: "Hit an opening and the ring slows: every tap while it's over that opening hits again.",
    cost: 3,
    atb: 2,
    uses: { kind: 'zone', indicatorSpeed: 30 },
    tap: { kind: 'blow', blow: { damage: 3, critDamage: 6, clashFactor: 0 } },
  },
  deathblow: {
    // crits only, hard; the indicator slows down to give a crit band a chance
    name: 'Deathblow',
    description: 'Hits only on a crit band, but hard. The ring slows to help.',
    cost: 2,
    atb: 1.5,
    uses: { kind: 'once' },
    indicatorSpeed: 80,
    tap: { kind: 'blow', blow: { damage: 0, critDamage: 28, clashFactor: 0, critOnly: true } },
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
    atb: 1.5,
    atbPerSecond: 0.5,
    uses: { kind: 'once' },
    hold: { kind: 'guard', takes: 0.5, maxMs: 2000, counter: true },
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
 * owns. Attack, Evade, Charge and Parry fill the four slots to start;
 * anything can replace them.
 * Kept apart from `TECHNIQUES` so a duel week never offers them as finds.
 */
export const BASICS: Record<string, TechniqueDef> = {
  attack: {
    name: 'Attack',
    description: 'A light blow, or a clash inside an attack.',
    cost: 0,
    atb: 0.5,
    uses: { kind: 'once' },
    tap: { kind: 'blow', blow: { damage: 5, critDamage: 10, clashFactor: 1 } },
  },
  evade: {
    // defence: the indicator spins faster; one blow cancelled, however hard it hits.
    // A crit gives its ATB back
    name: 'Evade',
    description: 'Tap inside an attack to dodge it, however hard it hits. Free on a crit.',
    cost: 0,
    atb: 1,
    uses: { kind: 'once' },
    indicatorSpeed: 200,
    tap: { kind: 'answer', all: false, refund: 'crit', look: 'evade' },
  },
  charge: {
    // offence: a big blow (and so a big clash), building exponentially over 2s (weak let go early, steep
    // at the end), the indicator speeding up the same way, so a big one is hard to aim
    name: 'Charge',
    description: 'Hold to charge, let go to strike: the longer the hold, the harder the blow. The ring speeds up as it builds.',
    cost: 0,
    atb: 1,
    atbPerSecond: 1,
    uses: { kind: 'once' },
    hold: { kind: 'charge', chargeMs: 2000, damage: 8, maxDamage: 40, critBonus: 10, clashFactor: 1, maxIndicatorSpeed: 360 },
  },
  parry: {
    // defence: the indicator spins faster; cancels any attack, and a parry that lands gives its ATB back.
    // A miss is dear
    name: 'Parry',
    description: 'Tap inside an attack to cancel it. Free if it lands; a miss is dear.',
    cost: 0,
    atb: 2,
    uses: { kind: 'once' },
    indicatorSpeed: 280,
    tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' },
  },
  sprint: {
    // nothing to start, then a bar a second while it's held
    name: 'Sprint',
    description: 'Hold to spin the ring much faster. It drains your ATB while held.',
    cost: 0,
    atb: 0,
    atbPerSecond: 1,
    uses: { kind: 'once' },
    hold: { kind: 'sprint', indicatorSpeed: 300 },
  },
};

/** What the first round's preparing starts on: four basics. Each round after starts on the last one's loadout. */
export const OPENING_LOADOUT: Loadout = {
  actives: ['attack', 'evade', 'charge', 'parry'],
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
  clash: 70,
  /** A clash that cancels the attack, and a parry. */
  cleanClash: 110,
  evade: 30,
  sweep: 140,
  hurt: 80,
  blocked: 40,
  /** A crit on a draw: the enemy staggered. */
  stagger: 160,
  /** Overspent: locked out. */
  overspent: 120,
};
