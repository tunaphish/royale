/**
 * Battle tuning, as plain data: the escalating duel (`docs/battle.md`).
 * Shapes and what every field means: `model/battle/types.ts`. Angles are
 * degrees clockwise from the top of the ring; speeds are degrees per second;
 * times are ms.
 */
import type { DuelRules, EnemyDef, LimbDef, LimbId, PlayerTuning, TechniqueDef } from '../model/battle/types';

/**
 * The battle's version. Bump the patch number with every change to the battle
 * (the minor for a restructuring) and add its notes to `docs/battle-changelog.md`.
 */
export const BATTLE_VERSION = '0.2.1';

/** The patch notes, rendered on GitHub; the main menu links to them. */
export const PATCH_NOTES_URL = 'https://github.com/tunaphish/royale/blob/main/docs/battle-changelog.md';

/**
 * The player's side. The core: one button whose base action taps to strike
 * or clash and holds to guard; the ATB gauge (3 bars, a bar every 2.5s,
 * starting empty; into debt is exhausted: blows hit twice as hard, nothing
 * new starts); the Skill timer (enables techniques; good plays push it,
 * guarding drains it); shattering a technique to heal. A couple of big blows
 * from dying: the damage, and the heals, are in the techniques.
 */
export const PLAYER: PlayerTuning = {
  health: 60,
  indicatorSpeed: 120,
  holdMs: 150,
  // the base action: a tap is a light blow on a limb, or a clash in an attack's arc; a hold is a block
  action: {
    name: 'Strike',
    tap: { kind: 'blow', blow: { damage: 4, critDamage: 8, clashFactor: 1 } },
    // a blow blocked costs a bar per 10 damage instead of HP; the Skill timer pauses and drains
    hold: { kind: 'guard', cost: 1, drainsSkill: true, counter: false },
  },
  stamina: { max: 3, start: 0, tapCost: 1, regenPerSecond: 0.4, pauseMs: 500, perDamage: 0.1, exhaustedDamage: 2 },
  skill: {
    // a technique every 25s on time alone; good plays push it (in ms), so about every 19s at an average pace
    fillMs: 25000,
    bonus: { hit: 1000, crit: 2500, clash: 2500, answer: 3000, broke: 4000 },
    // guarding costs progress: half a second off a second held, and a second per blow blocked
    guardDrain: { perSecond: 500, perBlow: 1000 },
  },
  // the crit zone at the centre of every enemy hit, 3° like a limb's crit band: a clash there spills nothing
  attackCritWidth: 3,
  shatter: { holdMs: 500, heal: 20 },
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
 * The player's loadout, one technique a quadrant. Each is an action, in the
 * base action's shape: committed, its tap and hold replace the base action's
 * (anything it leaves out does nothing) for its uses. Committing pays `cost`.
 */
export const TECHNIQUES: TechniqueDef[] = [
  {
    // offence: a big blow (and so a big clash), building exponentially over 2s (weak let go early, steep
    // at the end), the indicator speeding up the same way, so a big one is hard to aim
    name: 'Charge',
    limb: 'right-arm',
    cost: 1,
    uses: { kind: 'once' },
    hold: { kind: 'charge', chargeMs: 2000, damage: 8, maxDamage: 40, critBonus: 10, clashFactor: 1, maxIndicatorSpeed: 360 },
  },
  {
    // defence: a block at half the stamina (a bar per 20 damage), and the Skill timer keeps filling
    name: 'Shield',
    limb: 'left-arm',
    cost: 1,
    uses: { kind: 'once' },
    hold: { kind: 'guard', cost: 0.5, drainsSkill: false, counter: false },
  },
  {
    // defence, as the prototype's evade: the indicator spins faster; one blow cancelled, however hard it hits.
    // A flat bar, where blocking costs a bar per 10 damage: the answer to big blows. A crit gives the bar back
    name: 'Evade',
    limb: 'left-leg',
    cost: 1,
    uses: { kind: 'once' },
    indicatorSpeed: 200,
    tap: { kind: 'answer', all: false, refund: 'crit', look: 'evade' },
  },
  {
    // three taps for a bar, anywhere: each a light blow on a limb, or a clash at three times its damage
    name: 'Triple Strike',
    limb: 'right-leg',
    cost: 1,
    uses: { kind: 'taps', count: 3 },
    tap: { kind: 'blow', blow: { damage: 3, critDamage: 6, clashFactor: 3 } },
  },
];

/**
 * Techniques out of the loadout, kept to swap back in: they still work, Boot
 * still checks them, and the tests still cover them. Move one into
 * `TECHNIQUES` (on a free quadrant) to equip it.
 */
export const STORED_TECHNIQUES: TechniqueDef[] = [
  {
    // the technique breaker: a light blow that counts triple toward breaking the limb's technique
    name: 'Sunder',
    limb: 'right-leg',
    cost: 1,
    uses: { kind: 'once' },
    tap: { kind: 'blow', blow: { damage: 4, critDamage: 8, clashFactor: 0, breakMultiplier: 3 } },
  },
  {
    // defence: the indicator spins faster; cancels any attack, and a parry that lands gives its 2 bars back
    name: 'Parry',
    limb: 'left-arm',
    cost: 2,
    uses: { kind: 'once' },
    indicatorSpeed: 280,
    tap: { kind: 'answer', all: false, refund: 'always', look: 'parry' },
  },
  {
    // land it on a limb and the indicator slows; every tap until it leaves the zone hits again, free
    name: 'Flurry',
    limb: 'right-leg',
    cost: 1,
    uses: { kind: 'zone', indicatorSpeed: 30 },
    tap: { kind: 'blow', blow: { damage: 3, critDamage: 6, clashFactor: 0 } },
  },
  {
    // crits only, hard; the indicator slows down to give the crit band a chance
    name: 'Deathblow',
    limb: 'right-leg',
    cost: 1,
    uses: { kind: 'once' },
    indicatorSpeed: 80,
    tap: { kind: 'blow', blow: { damage: 0, critDamage: 28, clashFactor: 0, critOnly: true } },
  },
  {
    // clears every attack on the ring
    name: 'Sweep',
    limb: 'left-leg',
    cost: 2,
    uses: { kind: 'once' },
    tap: { kind: 'answer', all: true, refund: 'never', look: 'sweep' },
  },
  {
    // a block that strikes back at the limb nearest each blow blocked, for its damage
    name: 'Riposte',
    limb: 'right-leg',
    cost: 1,
    uses: { kind: 'once' },
    hold: { kind: 'guard', cost: 1, drainsSkill: true, counter: true },
  },
];

export const ENEMIES: Record<string, EnemyDef> = {
  // royale fauna: weaker and slower than a student, placeholder art
  beast: {
    name: 'Beast',
    character: 'beast',
    background: 'forest',
    health: 70,
    rounds: { actions: [1, 2], gapMs: [800, 1400], restMs: [5000, 7000] },
    openingMs: [3000, 4000],
    announceMs: 900,
    castMs: 1600,
    // its next technique every 22s: a beast escalates slower than a student
    techniqueMs: 22000,
    music: 'knight',
    attacks: [
      { name: 'Snap', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 7 }] },
      { name: 'Swipe', hits: [{ offset: 0, width: 36, windupMs: 2800, damage: 10 }] },
    ],
    // no poses: there's no art for them yet
    techniques: [
      {
        name: 'Maul', limb: 'right-arm', icon: '🐾', breakDamage: 24,
        effect: {
          kind: 'attack',
          cooldownMs: 12000,
          attack: { name: 'Maul', hits: [{ offset: 0, width: 44, windupMs: 3200, damage: 18 }] },
        },
      },
      {
        name: 'Bristle', icon: '🌵', limb: 'right-leg', breakDamage: 24,
        effect: { kind: 'thorns', damagePerSecond: 4 },
      },
    ],
  },
  thief: {
    name: 'Thief',
    character: 'thief',
    background: 'forest',
    health: 120,
    rounds: { actions: [2, 3], gapMs: [600, 1200], restMs: [5000, 7000] },
    openingMs: [5000, 6000],
    announceMs: 1000,
    castMs: 1800,
    // her next technique every 19s, about the player's pace at average play
    techniqueMs: 19000,
    music: 'knight',
    attacks: [{ name: 'Needle Jab', hits: [{ offset: 0, width: 26, windupMs: 2000, damage: 10 }] }],
    // Needle Jab from the start; then, a technique each time her timer fills, in this order: Thousand Cuts,
    // the ward, the cleave, thorns. The attacks are woven in whenever they're off cooldown. The ward shields
    // the arm the cleave comes from: break the ward to get at the cleave
    techniques: [
      {
        // the first to come: three quick cuts around the ring
        name: 'Thousand Cuts', limb: 'left-leg', icon: '🗡️', pose: 'thief-pose', breakDamage: 24,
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
      {
        name: 'Iron Ward', icon: '🛡️', limb: 'left-arm', pose: 'thief-pose', breakDamage: 24,
        effect: { kind: 'ward', limbs: ['right-arm'] },
      },
      {
        name: 'Crescent Cleave', limb: 'right-arm', icon: '🌙', pose: 'thief-pose', breakDamage: 30,
        effect: {
          kind: 'attack',
          cooldownMs: 10000,
          attack: { name: 'Crescent Cleave', hits: [{ offset: 0, width: 40, windupMs: 3000, damage: 30 }] },
        },
      },
      {
        // her defence: thorns, hurting the player while they hold the button (blocking or charging)
        name: 'Bramble Skin', icon: '🌿', limb: 'right-leg', pose: 'thief-pose', breakDamage: 24,
        effect: { kind: 'thorns', damagePerSecond: 6 },
      },
    ],
  },
  knight: {
    name: 'Knight',
    character: 'knight',
    background: 'forest',
    health: 120,
    // slower than the thief: fewer, heavier blows, longer rests
    rounds: { actions: [1, 2], gapMs: [900, 1400], restMs: [5000, 7000] },
    openingMs: [5000, 6000],
    announceMs: 1000,
    castMs: 1800,
    techniqueMs: 19000,
    music: 'knight',
    attacks: [
      { name: 'Pommel Strike', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 10 }] },
      { name: 'Shield Bash', hits: [{ offset: 0, width: 34, windupMs: 2600, damage: 14 }] },
    ],
    // a wall: light blows and clashing don't work on her, big blows and answers do. Armor first, so taps
    // stop working early; then the strike, the stance and momentum, in a random order
    techniques: [
      {
        // two limbs at random, anew each cast: 3 off every blow, toward breaking too. Plain taps do 1
        name: 'Plate Armor', limb: 'left-arm', icon: '🛡️', pose: 'knight-pose', breakDamage: 24, stage: 1,
        effect: { kind: 'armor', reduction: 3, limbs: 2 },
      },
      {
        // her signature: super armor. Taps and charges into it don't clash, they go through at half damage
        // and it still lands: Evade it, block it, or Shield it
        name: 'Oathblade', limb: 'right-arm', icon: '⚔️', pose: 'knight-pose', breakDamage: 30, stage: 2,
        effect: {
          kind: 'attack',
          cooldownMs: 11000,
          attack: { name: 'Oathblade', superArmor: 0.5, hits: [{ offset: 0, width: 36, windupMs: 2800, damage: 24 }] },
        },
      },
      {
        // a counter stance: blows on her limbs are parried and struck back at, fast; wait it out, or break it
        // with a full Charge
        name: 'Vigil', limb: 'right-leg', icon: '👁️', pose: 'knight-pose', breakDamage: 24, stage: 2,
        effect: {
          kind: 'stance',
          durationMs: 3000,
          cooldownMs: 14000,
          breakCharge: 1,
          counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] },
        },
      },
      {
        // every blow of hers not clashed or answered speeds her up 10%, up to 3; a clash, an answer or a break resets it
        name: 'Momentum', limb: 'left-leg', icon: '🔥', pose: 'knight-pose', breakDamage: 24, stage: 2,
        effect: { kind: 'momentum', perStack: 0.1, maxStacks: 3 },
      },
    ],
  },
};

/** The rules a duel against `enemy` plays by. */
export const duelRules = (enemy: EnemyDef): DuelRules => ({ player: PLAYER, limbs: LIMBS, techniques: TECHNIQUES, enemy });

/**
 * What a landed blow looks like: an FX from `data/fx.ts` played where it hit,
 * a freeze-frame, and the enemy shaking (`shakePx` at its strongest, fading
 * out over `shakeMs`). `charged` is a charge's blow.
 */
export const STRIKE_JUICE = {
  hit: { fx: 'strike-spark', hitStopMs: 45, shakePx: 6, shakeMs: 220 },
  crit: { fx: 'crit-burst', hitStopMs: 120, shakePx: 14, shakeMs: 380 },
  charged: { fx: 'crit-burst', hitStopMs: 160, shakePx: 18, shakeMs: 420 },
};

/** What getting hit looks and sounds like: an FX where the blow lands, a freeze-frame, a sound. */
export const HURT_JUICE = {
  hurt: { fx: 'player-hurt', hitStopMs: 80, sound: 'debuff' },
  blocked: { fx: 'guard-hit', hitStopMs: 40, sound: 'block' },
};

/**
 * What answering a blow looks like: the arc flashes, an FX where it would have
 * landed, a freeze-frame, a sound. A clash, parry and sweep also shake the enemy.
 */
export const DEFEND_JUICE = {
  clash: { fx: 'parry-clash', hitStopMs: 70, sound: 'block', shakePx: 6, shakeMs: 200 },
  parry: { fx: 'parry-clash', hitStopMs: 110, sound: 'block', shakePx: 10, shakeMs: 300 },
  evade: { fx: 'evade-dash', hitStopMs: 30, sound: 'window-advance' },
  sweep: { fx: 'parry-clash', hitStopMs: 140, sound: 'bomb', shakePx: 12, shakeMs: 350 },
};

/** What shattering a slot looks like: an FX on the player's side (low in the stage), a freeze-frame, a sound. */
export const SHATTER_JUICE = { fx: 'heal-burst', hitStopMs: 90, sound: 'vow-broken' };

/** A cast ending, the enemy's technique online: an FX on its limb, a freeze-frame. */
export const CAST_JUICE = { fx: 'rank-up', hitStopMs: 120 };

/** One-off sounds, by what plays them. */
export const SOUNDS = {
  /** A blow that found nothing. */
  miss: 'menu-exit',
  /** A tap or hold without the stamina for it. */
  short: 'stamina-depleted',
  /** Raising a guard (a block, a shield), and starting a charge. */
  guard: 'block',
  charge: 'scan',
  /** A blow on a warded limb. */
  warded: 'block',
  /** A technique enabled. */
  enabled: 'charged',
  /** The Skill timer full: a technique can be enabled. */
  skillReady: 'resurrect',
  /** A technique taking over the action button, and being unselected. */
  commit: 'action-ready',
  uncommit: 'menu-exit',
  /** The enemy starting to cast a technique, and the technique coming online. */
  enemyCast: 'smirk',
  enemyOnline: 'magic',
  /** An enemy technique broken. */
  enemyBroken: 'vow-stopped',
  /** Holding the button into thorns. */
  thorns: 'slime-noise',
  /** The enemy taking a stance, and parrying a blow in it. */
  stance: 'smirk',
  parried: 'block',
};

/** Enemy hits' color, on the ring and their countdown boxes; big ones (`BIG_HIT` damage or more) are darker and thicker. */
export const ATTACK_COLOR = 0xe8505b;
/** A hit this hard or harder is drawn big: thicker, darker, its countdown marked. Only a look: what it costs is its damage. */
export const BIG_HIT = 20;
export const HEAVY_ATTACK_COLOR = 0xa01830;
