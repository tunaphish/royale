/**
 * Battle tuning, as plain data: the escalating duel, fought in rounds
 * (`docs/living/battle.md`). Shapes and what every field means:
 * `model/battle/types.ts`. Angles are degrees clockwise from the top of the
 * ring; speeds are degrees per second; times are ms.
 */
import { ENEMY_TECHNIQUES } from './enemies/techniques';
import type { LimbDef, LimbId, Loadout, PassiveDef, PlayerTuning, TechniqueDef } from '../model/battle/types';

/**
 * The battle's version. Bump the patch number with every change to the battle
 * (the minor for a restructuring) and add its notes to `docs/living/battle-changelog.md`.
 */
export const BATTLE_VERSION = '0.9.0';

/** The patch notes, rendered on GitHub; the main menu links to them. */
export const PATCH_NOTES_URL = 'https://github.com/tunaphish/royale/blob/main/docs/living/battle-changelog.md';

/**
 * The player's side: the button does what the active on it does, and every
 * active has a cooldown. HP carries across every round, and nothing heals
 * between rounds (a duel week's HP is the run's). Mana fields techniques: each
 * round's income is added, the loadout's cost is spent when the round starts,
 * and the rest carries over.
 */
export const PLAYER: PlayerTuning = {
  health: 60,
  indicatorSpeed: 120,
  holdMs: 150,
  // the crit zone at the centre of every enemy hit, 3° like a limb's crit band: a clash there spills nothing
  attackCritWidth: 3,
  income: [6, 7, 8],
};

/**
 * How long every enemy action (an attack, a stance, a rest, a rush) is
 * announced at the top of the stage before it starts: the same for every
 * enemy, so the player always has the same time to react.
 */
export const ANNOUNCE_MS = 1000;

/** Every active's gauge, full, in points: what its `costs` spend from (`TechniqueDef`). The same size for all. */
export const GAUGE = 100;

/**
 * How long an active is locked out when it's used without enough in its
 * gauge to pay for it: overuse is punished, not just refused.
 */
export const LOCKOUT_MS = 3000;

/** The player's HP: a duel week's run starts with it. */
export const PLAYER_HEALTH = PLAYER.health;

/** The enemy's limbs on the ring, one at each diagonal, each with a small crit band at its centre. */
export const LIMBS: Record<LimbId, LimbDef> = {
  'right-arm': { name: 'right arm', angle: 45, width: 22, critWidth: 3 },
  'right-leg': { name: 'right leg', angle: 135, width: 22, critWidth: 3 },
  'left-leg': { name: 'left leg', angle: 225, width: 22, critWidth: 3 },
  'left-arm': { name: 'left arm', angle: 315, width: 22, critWidth: 3 },
};

/**
 * Every player active, by ID: what the player fields from before each round
 * (every one in a test fight, what they own in a duel week). They have no
 * limb: the player puts each on a quadrant. Tapping one's slot puts it on the
 * button, where it stays, used as often as its own gauge allows: every press
 * costs `costs.press`, a hold `costs.hold` a second, letting a charge go
 * `costs.release`, out of `GAUGE`, refilling empty to full over `refillMs`.
 * Two prices: `cost`, mana to field it for a round, and its gauge in the
 * round. The stronger, the more of both. Answers cost the most a press, and a
 * clean one gives it back.
 */
export const TECHNIQUES: Record<string, TechniqueDef> = {
  charge: {
    // offence: a big blow (and so a big clash), building exponentially over 2s (weak let go early, steep
    // at the end), the indicator speeding up the same way, so a big one is hard to aim
    name: 'Charge',
    description: 'Hold to charge, let go to strike: the longer the hold, the harder the blow. The ring speeds up as it builds; it goes off by itself when spent.',
    cost: 3,
    refillMs: 7000,
    costs: { press: 15, hold: 25, release: 25 },
    hold: { kind: 'charge', chargeMs: 2000, damage: 8, maxDamage: 40, critBonus: 10, clashFactor: 1, maxIndicatorSpeed: 360 },
  },
  shield: {
    // defence: up the moment the button goes down, every blow blocked whole, for up to 2s (as long as the gauge lasts)
    name: 'Shield',
    description: 'Hold to block every blow, whole, for up to 2 seconds.',
    cost: 2,
    refillMs: 8000,
    costs: { press: 25, hold: 35 },
    hold: { kind: 'guard', takes: 0, maxMs: 2000, counter: false },
  },
  evade: {
    // defence: the indicator spins faster; one blow cancelled, however hard it hits.
    // a crit gives its press back
    name: 'Evade',
    description: 'Tap inside an attack to dodge it, however hard it hits. Free on a crit.',
    cost: 2,
    refillMs: 6000,
    costs: { press: 40 },
    indicatorSpeed: 200,
    tap: { kind: 'answer', all: false, refund: 'crit', look: 'evade' },
  },
  sunder: {
    // the technique breaker: a light blow that counts triple toward breaking the limb
    name: 'Sunder',
    description: 'A light blow that counts triple toward breaking a limb.',
    cost: 2,
    refillMs: 7000,
    costs: { press: 40 },
    tap: { kind: 'blow', blow: { damage: 6, critDamage: 12, clashFactor: 0, breakMultiplier: 3 } },
  },
  parry: {
    // defence: the indicator spins faster; cancels any attack, and a parry that lands gives its press back.
    // A miss is dear
    name: 'Parry',
    description: 'Tap inside an attack to cancel it. Free if it lands; a miss is dear.',
    cost: 3,
    refillMs: 6000,
    costs: { press: 70 },
    indicatorSpeed: 280,
    tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' },
  },
  deathblow: {
    // crits only, hard; the indicator slows down to give the crit band a chance
    name: 'Deathblow',
    description: 'Hits only on a crit band, but hard. The ring slows to help.',
    cost: 2,
    refillMs: 7000,
    costs: { press: 60 },
    indicatorSpeed: 80,
    tap: { kind: 'blow', blow: { damage: 0, critDamage: 28, clashFactor: 0, critOnly: true } },
  },
  sweep: {
    // clears every attack on the ring: the strongest answer, a whole gauge
    name: 'Sweep',
    description: 'Tap to clear every attack on the ring.',
    cost: 4,
    refillMs: 12000,
    costs: { press: 100 },
    tap: { kind: 'answer', all: true, refund: 'never', look: 'sweep' },
  },
  riposte: {
    // a guard that takes half, and strikes back at the limb nearest each blow blocked, for its damage
    name: 'Riposte',
    description: 'Hold to guard for up to 2 seconds: blows take half, and each strikes back.',
    cost: 3,
    refillMs: 9000,
    costs: { press: 25, hold: 35 },
    hold: { kind: 'guard', takes: 0.5, maxMs: 2000, counter: true },
  },
};

/**
 * Actives out of the game, kept to bring back: they still work, Boot still
 * checks them, and the tests still cover them, but they're never offered.
 * Move one into `TECHNIQUES` to bring it back.
 */
export const STORED_TECHNIQUES: Record<string, TechniqueDef> = {};

/**
 * Every player passive, by ID: always on while it's in the loadout. Each sits
 * on its own quadrant (several can share one). Fielded like actives, for
 * their `cost`, before each round.
 */
export const PASSIVES: Record<string, PassiveDef> = {
  'iron-skin': {
    name: 'Iron Skin', limb: 'left-arm', icon: '🪨',
    description: 'Blows that hurt you do 2 less.',
    cost: 2,
    effect: { kind: 'armor', reduction: 2 },
  },
  'quick-hands': {
    name: 'Quick Hands', limb: 'right-arm', icon: '⚡',
    description: 'Techniques refill 20% sooner.',
    cost: 3,
    effect: { kind: 'cooldown', multiplier: 0.8 },
  },
  focus: {
    name: 'Focus', limb: 'right-leg', icon: '🎯',
    description: 'Crit bands are twice as wide, on limbs and attacks.',
    cost: 2,
    effect: { kind: 'focus', multiplier: 2 },
  },
  'second-wind': {
    name: 'Second Wind', limb: 'left-leg', icon: '🌬️',
    description: '8 HP back at the start of every round after the first.',
    cost: 2,
    effect: { kind: 'second-wind', heal: 8 },
  },
};

/**
 * Each quadrant's basic action: what it does with no active on it. An active
 * put on a quadrant replaces its basic; taking it off brings the basic back,
 * so the player always has something to do. Free, never picked.
 */
export const BASICS: Record<LimbId, TechniqueDef> = {
  'left-arm': {
    // a timed block: up the moment the button goes down, everything blocked, but only for a moment
    name: 'Block',
    description: 'Hold to block every blow, whole, for a moment. Deals no damage.',
    cost: 0,
    refillMs: 3000,
    costs: { press: 20, hold: 100 },
    hold: { kind: 'guard', takes: 0, maxMs: 600, counter: false },
  },
  'right-arm': {
    name: 'Punch',
    description: 'A light blow, or a clash inside an attack.',
    cost: 0,
    refillMs: 6000,
    costs: { press: 35 },
    tap: { kind: 'blow', blow: { damage: 5, critDamage: 10, clashFactor: 1 } },
  },
  'left-leg': {
    // 2s of sprinting on a full gauge, refilling empty to full in 8s
    name: 'Sprint',
    description: 'Hold to spin the ring much faster, for as long as its gauge lasts. It refills slowly.',
    cost: 0,
    refillMs: 8000,
    costs: { press: 0, hold: 50 },
    hold: { kind: 'sprint', indicatorSpeed: 300 },
  },
  'right-leg': {
    name: 'Kick',
    description: 'A medium blow, or a clash inside an attack.',
    cost: 0,
    refillMs: 8000,
    costs: { press: 60 },
    tap: { kind: 'blow', blow: { damage: 10, critDamage: 20, clashFactor: 1 } },
  },
};

/** What the first round's preparing starts on: the basics alone. Each round after starts on the last one's loadout. */
export const OPENING_LOADOUT: Loadout = {
  actives: {},
  passives: [],
};

/** Everything a fight (`Match`) reads: the data above. */
export const MATCH_CONTENT = {
  player: PLAYER,
  limbs: LIMBS,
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
  /** A clash that spills nothing (a crit, or a big enough blow), and a parry. */
  cleanClash: 110,
  evade: 30,
  sweep: 140,
  hurt: 80,
  blocked: 40,
  /** A crit on a draw: the enemy staggered. */
  stagger: 160,
  /** A blow read and caught. */
  caught: 90,
};
