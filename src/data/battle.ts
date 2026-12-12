/**
 * Battle tuning, as plain data: the escalating duel (`docs/battle.md`).
 * Shapes and what every field means: `model/battle/types.ts`. Angles are
 * degrees clockwise from the top of the ring; speeds are degrees per second;
 * times are ms.
 */
import type { DuelRules, EnemyDef, LimbDef, LimbId, PlayerTuning, TechniqueDef } from '../model/battle/types';

/**
 * The battle's version. Bump the patch number with every change to the battle
 * and add its notes to `docs/battle-changelog.md`.
 */
export const BATTLE_VERSION = '0.1.12';

/** The patch notes, rendered on GitHub; the main menu links to them. */
export const PATCH_NOTES_URL = 'https://github.com/tunaphish/royale/blob/main/docs/battle-changelog.md';

/**
 * Paced like the ATB prototype: stamina is the ATB gauge, three bars filling
 * one after another, a bar every 2.5s, starting empty. A tap costs a bar. Blocking pays for
 * blows with bars instead of HP (a bar per 10 damage) and drains a quarter of a bar a second while held.
 * Paying more than there is goes below zero, exhausted: blows do double damage
 * and nothing can be done until the gauge climbs back, as the prototype's ATB debt.
 * Plain blows are weak on purpose: the damage is in the techniques.
 */
export const PLAYER: PlayerTuning = {
  health: 60,
  stamina: { max: 3, start: 0, tapCost: 1, regenPerSecond: 0.4, pauseMs: 500, blockPerDamage: 0.1, exhaustedDamage: 2 },
  // a technique can be enabled every 25s on time alone; good plays push the timer forward (in ms),
  // so at an average pace it's about every 19s, and playing well gets them sooner
  unlock: { unlockMs: 25000, bonus: { hit: 1000, crit: 2500, clash: 2500, answer: 3000, broke: 4000 },
    // blocking costs progress: half a second off the timer for each second held, and a second per blow blocked
    blockDrain: { perSecond: 500, perBlow: 1000 },
    shatterMs: 500,
  },
  shatterHeal: 20,
  damage: 4,
  critDamage: 8,
  // a plain tap's clash: it cancels an attack, and what's left of it after its own damage spills over as stamina
  clashFactor: 1,
  // the crit zone at the centre of every enemy hit, 3° like a limb's crit band: a clash there spills
  // nothing, an evade there gives its bar back
  attackCritWidth: 3,
  holdMs: 150,
  indicatorSpeed: 120,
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
 * The player's loadout, one technique a quadrant. Enabled (when the unlock
 * timer allows), a tap on its slot commits it to the action button; used, it
 * cools down, still enabled.
 */
export const TECHNIQUES: TechniqueDef[] = [
  {
    // offence: a big blow (and so a big clash). It builds exponentially over 2s (weak let go
    // early, steep at the end), and the indicator speeds up the same way, so a big one is hard to aim
    name: 'Charge',
    limb: 'right-arm',
    effect: { kind: 'charge', chargeMs: 2000, damage: 8, maxDamage: 40, critBonus: 10, maxIndicatorSpeed: 360 },
  },
  {
    // defence: hold to shield. Like a block, but a blow costs half the stamina (a bar per 20 damage),
    // and the Skill timer keeps filling. Ends when let go
    name: 'Shield',
    limb: 'left-arm',
    cost: 1,
    effect: { kind: 'shield', perDamage: 0.05 },
  },
  {
    // defence, as the prototype's evade: the indicator spins faster; one blow misses, however hard it hits.
    // A flat bar, where blocking costs a bar per 10 damage: the answer to big blows
    name: 'Evade',
    limb: 'left-leg',
    indicatorSpeed: 200,
    effect: { kind: 'evade' },
  },
  {
    // three free taps for a bar, anywhere: each a light blow on a limb, or a clash at three times its damage
    // in an attack's arc (it meets other blows easily). Unselected when the three are spent
    name: 'Triple Strike',
    limb: 'right-leg',
    effect: { kind: 'triple', taps: 3, damage: 3, critDamage: 6, clashFactor: 3 },
  },
];

/**
 * Techniques out of the loadout, kept to swap back in: they still work, Boot
 * still checks them, and the tests still cover them. Move one into
 * `TECHNIQUES` (on a free quadrant) to equip it.
 */
export const STORED_TECHNIQUES: TechniqueDef[] = [
  {
    // the technique breaker: a light blow that counts triple toward breaking the limb's technique.
    // Weak for HP, strong for undoing her escalation
    name: 'Sunder',
    limb: 'right-leg',
    effect: { kind: 'sunder', damage: 4, critDamage: 8, breakMultiplier: 3 },
  },
  {
    // defence: the indicator spins faster; costs two bars, cancels any attack, and gives the bars back if it lands
    name: 'Parry',
    limb: 'left-arm',
    indicatorSpeed: 280,
    cost: 2,
    effect: { kind: 'parry' },
  },
  {
    // offence: land it on a limb and the indicator slows; tap as fast as you can until it leaves the zone,
    // every tap a free light hit. Good for breaking a technique
    name: 'Flurry',
    limb: 'right-leg',
    effect: { kind: 'flurry', damage: 3, critDamage: 6, indicatorSpeed: 30 },
  },
  {
    // offence: crits only, hard; the indicator slows down to give the crit band a chance
    name: 'Deathblow',
    limb: 'right-leg',
    indicatorSpeed: 80,
    effect: { kind: 'deathblow', damage: 28 },
  },
  {
    // defence: clears every attack on the ring
    name: 'Sweep',
    limb: 'left-leg',
    cost: 2,
    effect: { kind: 'sweep' },
  },
  {
    // a counter: hold to block, and every blow blocked strikes back at the limb nearest it for its damage.
    // Strong against her big blows, if you read them and hold your nerve
    name: 'Riposte',
    limb: 'right-leg',
    effect: { kind: 'riposte' },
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
};

/** The rules a duel against `enemy` plays by. */
export const duelRules = (enemy: EnemyDef): DuelRules => ({ player: PLAYER, limbs: LIMBS, techniques: TECHNIQUES, enemy });

/**
 * What a landed blow looks like: an FX from `data/fx.ts` played where it hit,
 * a freeze-frame, and the enemy shaking (`shakePx` at its strongest, fading
 * out over `shakeMs`). `heavy` is a charged blow.
 */
export const STRIKE_JUICE = {
  hit: { fx: 'strike-spark', hitStopMs: 45, shakePx: 6, shakeMs: 220 },
  crit: { fx: 'crit-burst', hitStopMs: 120, shakePx: 14, shakeMs: 380 },
  heavy: { fx: 'crit-burst', hitStopMs: 160, shakePx: 18, shakeMs: 420 },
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
  /** Starting to block (or riposte, or shield), and starting a charge. */
  block: 'block',
  charge: 'scan',
  /** A blow on a warded limb. */
  warded: 'block',
  /** A technique enabled. */
  enabled: 'charged',
  /** The unlock timer full: a technique can be enabled. */
  unlockReady: 'resurrect',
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
};

/** Enemy hits' color, on the ring and their countdown boxes; big ones (`BIG_HIT` damage or more) are darker and thicker. */
export const ATTACK_COLOR = 0xe8505b;
/** A hit this hard or harder is drawn big: thicker, darker, its countdown marked. Only a look: what it costs is its damage. */
export const BIG_HIT = 20;
export const HEAVY_ATTACK_COLOR = 0xa01830;
