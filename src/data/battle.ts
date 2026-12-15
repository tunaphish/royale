/**
 * Battle tuning, as plain data: the escalating duel, fought in rounds
 * (`docs/battle.md`). Shapes and what every field means:
 * `model/battle/types.ts`. Angles are degrees clockwise from the top of the
 * ring; speeds are degrees per second; times are ms.
 */
import type { EnemyDef, EnemyTechniqueDef, LimbDef, LimbId, Loadout, PassiveDef, PlayerTuning, TechniqueDef } from '../model/battle/types';

/**
 * The battle's version. Bump the patch number with every change to the battle
 * (the minor for a restructuring) and add its notes to `docs/battle-changelog.md`.
 */
export const BATTLE_VERSION = '0.4.1';

/** The patch notes, rendered on GitHub; the main menu links to them. */
export const PATCH_NOTES_URL = 'https://github.com/tunaphish/royale/blob/main/docs/battle-changelog.md';

/**
 * The player's side: the button does what the active on it does, and every
 * active has a cooldown. HP carries across every
 * round; shattering a limb between rounds is the heal.
 */
export const PLAYER: PlayerTuning = {
  health: 60,
  indicatorSpeed: 120,
  holdMs: 150,
  // the crit zone at the centre of every enemy hit, 3° like a limb's crit band: a clash there spills nothing
  attackCritWidth: 3,
  shatterHeal: 20,
};

/** The player's HP, carried in and out of the royale. */
export const PLAYER_HEALTH = PLAYER.health;

/** The enemy's limbs on the ring, one at each diagonal, each with a small crit band at its centre. */
export const LIMBS: Record<LimbId, LimbDef> = {
  'right-arm': { name: 'right arm', angle: 45, width: 22, critWidth: 3 },
  'right-leg': { name: 'right leg', angle: 135, width: 22, critWidth: 3 },
  'left-leg': { name: 'left leg', angle: 225, width: 22, critWidth: 3 },
  'left-arm': { name: 'left arm', angle: 315, width: 22, critWidth: 3 },
};

/**
 * Every player active, by ID: what the opening loadout is chosen from and
 * what's offered between rounds. They have no limb: the player puts each on
 * a quadrant. Tapping one's slot puts it on the button for
 * its uses; then it cools down. Cooldowns are the balance: the stronger, the longer.
 */
export const TECHNIQUES: Record<string, TechniqueDef> = {
  charge: {
    // offence: a big blow (and so a big clash), building exponentially over 2s (weak let go early, steep
    // at the end), the indicator speeding up the same way, so a big one is hard to aim
    name: 'Charge',
    description: 'Hold to charge, let go to strike: the longer the hold, the harder the blow. The ring speeds up as it builds.',
    cooldownMs: 6000,
    uses: { kind: 'once' },
    hold: { kind: 'charge', chargeMs: 2000, damage: 8, maxDamage: 40, critBonus: 10, clashFactor: 1, maxIndicatorSpeed: 360 },
  },
  shield: {
    // defence: up the moment the button goes down, every blow blocked whole, for up to 2s
    name: 'Shield',
    description: 'Hold to block every blow, whole, for up to 2 seconds.',
    cooldownMs: 7000,
    uses: { kind: 'once' },
    hold: { kind: 'guard', takes: 0, maxMs: 2000, counter: false },
  },
  evade: {
    // defence: the indicator spins faster; one blow cancelled, however hard it hits.
    // A crit skips the cooldown
    name: 'Evade',
    description: 'Tap inside an attack to dodge it, however hard it hits. Ready again at once on a crit.',
    cooldownMs: 3500,
    uses: { kind: 'once' },
    indicatorSpeed: 200,
    tap: { kind: 'answer', all: false, refund: 'crit', look: 'evade' },
  },
  'triple-strike': {
    // three taps, anywhere: each a light blow on a limb, or a clash at three times its damage
    name: 'Triple Strike',
    description: 'Three taps, each a light blow on a limb, or a clash at triple strength inside an attack.',
    cooldownMs: 4500,
    uses: { kind: 'taps', count: 3 },
    tap: { kind: 'blow', blow: { damage: 4, critDamage: 8, clashFactor: 3 } },
  },
  sunder: {
    // the technique breaker: a light blow that counts triple toward breaking the limb
    name: 'Sunder',
    description: 'A light blow that counts triple toward breaking a limb.',
    cooldownMs: 4000,
    uses: { kind: 'once' },
    tap: { kind: 'blow', blow: { damage: 6, critDamage: 12, clashFactor: 0, breakMultiplier: 3 } },
  },
  parry: {
    // defence: the indicator spins faster; cancels any attack, and a parry that lands is ready again at once.
    // A miss is a long wait
    name: 'Parry',
    description: 'Tap inside an attack to cancel it. Ready again at once if it lands; a miss is a long wait.',
    cooldownMs: 6000,
    uses: { kind: 'once' },
    indicatorSpeed: 280,
    tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' },
  },
  flurry: {
    // land it on a limb and the indicator slows; every tap until it leaves the zone hits again
    name: 'Flurry',
    description: "Tap a limb and the ring slows: every tap while it's over that limb hits again.",
    cooldownMs: 8000,
    uses: { kind: 'zone', indicatorSpeed: 30 },
    tap: { kind: 'blow', blow: { damage: 3, critDamage: 6, clashFactor: 0 } },
  },
  deathblow: {
    // crits only, hard; the indicator slows down to give the crit band a chance
    name: 'Deathblow',
    description: 'Hits only on a crit band, but hard. The ring slows to help.',
    cooldownMs: 5000,
    uses: { kind: 'once' },
    indicatorSpeed: 80,
    tap: { kind: 'blow', blow: { damage: 0, critDamage: 28, clashFactor: 0, critOnly: true } },
  },
  sweep: {
    // clears every attack on the ring: the strongest answer, the longest wait
    name: 'Sweep',
    description: 'Tap to clear every attack on the ring.',
    cooldownMs: 12000,
    uses: { kind: 'once' },
    tap: { kind: 'answer', all: true, refund: 'never', look: 'sweep' },
  },
  riposte: {
    // a guard that takes half, and strikes back at the limb nearest each blow blocked, for its damage
    name: 'Riposte',
    description: 'Hold to guard for up to 2 seconds: blows take half, and each strikes back.',
    cooldownMs: 8000,
    uses: { kind: 'once' },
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
 * on its own quadrant (several can share one), and goes if that quadrant is
 * shattered. Picked in the opening (up to `OPENING_PASSIVES`) and between rounds.
 */
export const PASSIVES: Record<string, PassiveDef> = {
  'iron-skin': {
    name: 'Iron Skin', limb: 'left-arm', icon: '🪨',
    description: 'Blows that hurt you do 2 less.',
    effect: { kind: 'armor', reduction: 2 },
  },
  'quick-hands': {
    name: 'Quick Hands', limb: 'right-arm', icon: '⚡',
    description: 'Every cooldown is 20% shorter.',
    effect: { kind: 'cooldown', multiplier: 0.8 },
  },
  focus: {
    name: 'Focus', limb: 'right-leg', icon: '🎯',
    description: 'Crit bands are twice as wide, on limbs and attacks.',
    effect: { kind: 'focus', multiplier: 2 },
  },
  'second-wind': {
    name: 'Second Wind', limb: 'left-leg', icon: '🌬️',
    description: '8 HP back at the start of every round after the first.',
    effect: { kind: 'second-wind', heal: 8 },
  },
};

/**
 * Each quadrant's basic action: what it does with no active on it. An active
 * put on a quadrant replaces its basic; shattering the active brings the basic
 * back, so the player always has something to do. Never offered or picked.
 */
export const BASICS: Record<LimbId, TechniqueDef> = {
  'left-arm': {
    // a timed block: up the moment the button goes down, everything blocked, but only for a moment
    name: 'Block',
    description: 'Hold to block every blow, whole, for a moment. Deals no damage.',
    cooldownMs: 1500,
    uses: { kind: 'once' },
    hold: { kind: 'guard', takes: 0, maxMs: 600, counter: false },
  },
  'right-arm': {
    name: 'Punch',
    description: 'A light blow, or a clash inside an attack.',
    cooldownMs: 2500,
    uses: { kind: 'once' },
    tap: { kind: 'blow', blow: { damage: 5, critDamage: 10, clashFactor: 1 } },
  },
  'left-leg': {
    // a gauge, not a cooldown: 2s of sprinting, refilling empty to full in 8s
    name: 'Sprint',
    description: 'Hold to spin the ring much faster, for as long as its gauge lasts. It refills slowly.',
    cooldownMs: 0,
    uses: { kind: 'gauge', ms: 2000, refillMs: 8000 },
    hold: { kind: 'sprint', indicatorSpeed: 300 },
  },
  'right-leg': {
    name: 'Kick',
    description: 'A medium blow, or a clash inside an attack.',
    cooldownMs: 6000,
    uses: { kind: 'once' },
    tap: { kind: 'blow', blow: { damage: 10, critDamage: 20, clashFactor: 1 } },
  },
};

/** How many actives the opening pick puts on quadrants, over their basics, at most. */
export const OPENING_ACTIVES = 2;
/** How many passives the opening pick takes, at most. */
export const OPENING_PASSIVES = 2;

/** What the opening pick starts on: the basics alone. */
export const OPENING_LOADOUT: Loadout = {
  actives: {},
  passives: [],
};

/**
 * Every enemy technique, by ID: each enemy opens with some (`EnemyDef.techniques`)
 * and picks another from all of these between rounds. Actives (signature
 * attacks, stances, rests, rushes) act on their own cooldowns, one per limb;
 * passives are always on. Every technique on a limb breaks together.
 */
export const ENEMY_TECHNIQUES: Record<string, EnemyTechniqueDef> = {
  // ---- signature attacks: used whenever they're off cooldown, woven into the rotation
  'thousand-cuts': {
    // the thief's: three quick cuts around the ring
    name: 'Thousand Cuts', limb: 'left-leg', icon: '🗡️', breakDamage: 24,
    description: 'Three quick cuts around the ring.',
    effect: {
      kind: 'attack',
      cooldownMs: 8000,
      attack: {
        name: 'Thousand Cuts',
        hits: [
          { offset: 0, width: 20, windupMs: 2600, damage: 7 },
          { offset: 100, width: 20, windupMs: 3100, damage: 7 },
          { offset: 220, width: 20, windupMs: 3600, damage: 7 },
        ],
      },
    },
  },
  'crescent-cleave': {
    // the thief's big one: 30 in one arc
    name: 'Crescent Cleave', limb: 'right-arm', icon: '🌙', breakDamage: 30,
    description: 'One huge, slow blow.',
    effect: {
      kind: 'attack',
      cooldownMs: 10000,
      attack: { name: 'Crescent Cleave', hits: [{ offset: 0, width: 40, windupMs: 3000, damage: 30 }] },
    },
  },
  oathblade: {
    // the knight's: super armor. Taps and charges into it don't clash, they go through at half damage
    // and it still lands: evade it, parry it, or shield it
    name: 'Oathblade', limb: 'right-arm', icon: '⚔️', breakDamage: 30,
    description: 'A heavy blow with super armor: light blows and charges go through at half damage and it still lands. Evade, parry or shield it.',
    effect: {
      kind: 'attack',
      cooldownMs: 11000,
      attack: { name: 'Oathblade', superArmor: 0.5, hits: [{ offset: 0, width: 36, windupMs: 2800, damage: 24 }] },
    },
  },
  'swallow-return': {
    // Rena's: a cut that turns back like a swallow: on one limb, then 1.6s in it jumps to the other side of the
    // ring and lands 1s later. Untouchable until it turns: wait for it, then clash, evade or block
    name: 'Swallow Return', limb: 'left-arm', icon: '🐦', breakDamage: 24,
    description: "A cut that jumps to the other side of the ring partway through. You can't touch it until it turns.",
    effect: {
      kind: 'attack',
      cooldownMs: 9000,
      attack: { name: 'Swallow Return', turn: { afterMs: 1600, by: 180 }, hits: [{ offset: 0, width: 28, windupMs: 2600, damage: 18 }] },
    },
  },
  iai: {
    // Rena's quick draw: sheathed, hidden until its last 0.7s, landing 3s after it's on the ring. Its crit zone
    // is three times as wide: a crit clash (or evade) cuts it off clean and staggers her 2.5s
    name: 'Iai: Severing Draw', limb: 'right-arm', icon: '🌸', breakDamage: 30,
    description: 'A draw hidden until its last moments. Its crit zone is wide: a crit clash or evade cuts it off and staggers her.',
    effect: {
      kind: 'attack',
      cooldownMs: 14000,
      attack: { name: 'Severing Draw', hiddenMs: 2300, staggerMs: 2500, hits: [{ offset: 0, width: 30, windupMs: 3000, damage: 28, critWidth: 9 }] },
    },
  },
  maul: {
    // the beast's: one wide, heavy swipe
    name: 'Maul', limb: 'right-arm', icon: '🐾', breakDamage: 24,
    description: 'One wide, heavy swipe.',
    effect: {
      kind: 'attack',
      cooldownMs: 12000,
      attack: { name: 'Maul', hits: [{ offset: 0, width: 44, windupMs: 3200, damage: 18 }] },
    },
  },

  // ---- other actives: taken in place of an attack whenever they're off cooldown
  vigil: {
    // the knight's counter stance: blows on her limbs are parried and struck back at, fast; wait it out, or
    // break it with a full Charge
    name: 'Vigil', limb: 'right-leg', icon: '👁️', breakDamage: 24,
    description: 'A stance: for a while, every blow on its limbs is parried and struck back at. Wait it out, or break it with a full Charge.',
    effect: {
      kind: 'stance',
      durationMs: 3000,
      cooldownMs: 14000,
      breakCharge: 1,
      counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] },
    },
  },
  'tea-break': {
    // Rena stops to pour tea: 3.5s without attacking, healing 4 HP a second (14 at most). A blow that lands ends
    // it, and she's flustered: her next attack 1.5s later
    name: 'Tea Break', limb: 'left-leg', icon: '🍵', breakDamage: 24,
    description: 'Stops to rest, healing. A blow that lands ends it, and flusters her.',
    effect: { kind: 'rest', cooldownMs: 16000, durationMs: 3500, healPerSecond: 4, maxHeal: 14, flusterMs: 1500 },
  },

  // ---- passives: always on while their limb holds
  'iron-ward': {
    // wards the right arm (where the signatures come from): it takes no damage, so its techniques can't break
    name: 'Iron Ward', limb: 'left-arm', icon: '🛡️', breakDamage: 24,
    description: "Wards the right arm: it takes no damage, so its techniques can't break.",
    effect: { kind: 'ward', limbs: ['right-arm'] },
  },
  'bramble-skin': {
    // thorns over two limbs at random, spilling 5–25° past them: holding the button over them hurts a lot
    name: 'Bramble Skin', limb: 'right-leg', icon: '🌿', breakDamage: 24,
    description: 'Thorns over two limbs: holding the button over them hurts a lot.',
    effect: { kind: 'thorns', damagePerSecond: 24, limbs: 2, spread: [5, 25] },
  },
  'plate-armor': {
    // two limbs at random, anew each round: 3 off every blow, toward breaking too
    name: 'Plate Armor', limb: 'left-arm', icon: '🛡️', breakDamage: 24,
    description: 'Two limbs take less from every blow, toward breaking too.',
    effect: { kind: 'armor', reduction: 3, limbs: 2 },
  },
  momentum: {
    // every blow not clashed or answered speeds it up 10%, up to 3; a clash, an answer or a break resets it
    name: 'Momentum', limb: 'left-leg', icon: '🔥', breakDamage: 24,
    description: 'Every blow that gets through speeds it up, up to 3 times. A clash, an answer or a break resets it.',
    effect: { kind: 'momentum', perStack: 0.1, maxStacks: 3 },
  },
  'minds-eye': {
    // Rena reads you: the same limb twice in a row is caught bare-handed, and sets the player's actives back 2s
    name: "Mind's Eye", limb: 'right-leg', icon: '👁️', breakDamage: 24,
    description: 'Hit the same limb twice in a row and she catches it, setting your actives back 2 seconds.',
    effect: { kind: 'read', delayMs: 2000 },
  },
  bristle: {
    // the beast's thorns, lighter than the thief's but spilling further
    name: 'Bristle', limb: 'right-leg', icon: '🌵', breakDamage: 24,
    description: 'Thorns over two limbs, spreading far past them: holding the button over them hurts.',
    effect: { kind: 'thorns', damagePerSecond: 16, limbs: 2, spread: [10, 35] },
  },
};

/** Every round's HP, for every enemy for now. */
const ROUND_HEALTH = 80;
/** Rounds in a fight, for every enemy for now. */
const ROUNDS = 3;

/** What an enemy dressed as someone else (a royale student) says between rounds, in place of its own `story`: narration about `them`. */
export const DRESSED_ROUND_STORY = 'battle-rounds';

export const ENEMIES: Record<string, EnemyDef> = {
  thief: {
    name: 'Thief',
    character: 'thief',
    story: 'battle-thief',
    background: 'forest',
    health: ROUND_HEALTH,
    rounds: ROUNDS,
    pose: 'thief-pose',
    pacing: { actions: [2, 3], gapMs: [600, 1200], restMs: [5000, 7000] },
    openingMs: [5000, 6000],
    announceMs: 1000,
    music: 'knight',
    attacks: [{ name: 'Needle Jab', hits: [{ offset: 0, width: 26, windupMs: 2000, damage: 10 }] }],
    // the ward shields the arm the cleave comes from: break the ward to get at the cleave
    techniques: ['thousand-cuts', 'crescent-cleave', 'iron-ward', 'bramble-skin'],
  },
  knight: {
    name: 'Knight',
    character: 'knight',
    story: 'battle-knight',
    background: 'forest',
    health: ROUND_HEALTH,
    rounds: ROUNDS,
    pose: 'knight-pose',
    // slower than the thief: fewer, heavier blows, longer rests
    pacing: { actions: [1, 2], gapMs: [900, 1400], restMs: [5000, 7000] },
    openingMs: [5000, 6000],
    announceMs: 1000,
    music: 'knight',
    attacks: [
      { name: 'Pommel Strike', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 10 }] },
      { name: 'Shield Bash', hits: [{ offset: 0, width: 34, windupMs: 2600, damage: 14 }] },
    ],
    // a wall: light blows and clashing don't work on her, big blows and answers do
    techniques: ['oathblade', 'vigil', 'plate-armor', 'momentum'],
  },
  // a samurai who works the cafeteria counter: calm, waits, then cuts once. She tests watching, not force
  rena: {
    name: 'Rena',
    character: 'rena',
    story: 'battle-rena',
    background: 'cafeteria',
    health: ROUND_HEALTH,
    rounds: ROUNDS,
    pose: 'rena-pose',
    pacing: { actions: [1, 2], gapMs: [700, 1200], restMs: [5500, 7000] },
    openingMs: [5000, 6000],
    announceMs: 1000,
    announceStyle: 'ink',
    music: 'knight',
    attacks: [
      { name: 'Draw Cut', hits: [{ offset: 0, width: 26, windupMs: 1600, damage: 8 }] },
      // two cuts on the same arc, half a second apart: clash twice
      { name: 'Kesa Slash', hits: [{ offset: 0, width: 28, windupMs: 2000, damage: 7 }, { offset: 0, width: 28, windupMs: 2500, damage: 7 }] },
    ],
    // keep moving round the ring; wait for the swallow to turn; strike while she sips. The draw may come later
    techniques: ['swallow-return', 'tea-break', 'minds-eye', 'iron-ward'],
  },
  // royale fauna: placeholder art, no pose
  beast: {
    name: 'Beast',
    character: 'beast',
    story: 'battle-beast',
    background: 'forest',
    health: ROUND_HEALTH,
    rounds: ROUNDS,
    pacing: { actions: [1, 2], gapMs: [800, 1400], restMs: [5000, 7000] },
    openingMs: [3000, 4000],
    announceMs: 900,
    music: 'knight',
    attacks: [
      { name: 'Snap', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 7 }] },
      { name: 'Swipe', hits: [{ offset: 0, width: 36, windupMs: 2800, damage: 10 }] },
    ],
    techniques: ['maul', 'thousand-cuts', 'bristle', 'momentum'],
  },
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
  openingActives: OPENING_ACTIVES,
  openingPassives: OPENING_PASSIVES,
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
