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
export const BATTLE_VERSION = '0.1.1';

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
  stamina: { max: 3, start: 0, tapCost: 1, regenPerSecond: 0.4, pauseMs: 500, holdPerSecond: 0.25, blockPerDamage: 0.1, exhaustedDamage: 2 },
  mana: { max: 12, hit: 1, crit: 2, clash: 3, slotCost: 6, infusePerSecond: 8, shatterMs: 500, lockoutMs: 8000 },
  shatterHeal: 20,
  damage: 4,
  critDamage: 8,
  guardBreakMs: 1000,
  holdMs: 150,
  indicatorSpeed: 120,
  ambushMana: 6,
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
 * The player's loadout, one technique a quadrant. Infused, a tap on its slot
 * commits it to the action button; used, it cools down, still infused.
 */
export const TECHNIQUES: TechniqueDef[] = [
  {
    // offence: a heavy blow, which also clashes heavy attacks. It builds exponentially over 2s (weak let go
    // early, steep at the end), and the indicator speeds up the same way, so a big one is hard to aim
    name: 'Charge',
    limb: 'right-arm',
    cooldownMs: 6000,
    effect: { kind: 'charge', chargeMs: 2000, damage: 8, maxDamage: 40, critBonus: 10, maxIndicatorSpeed: 360 },
  },
  {
    // defence: the indicator spins faster; costs two bars, cancels any attack, and gives the bars back if it lands
    name: 'Parry',
    limb: 'left-arm',
    cooldownMs: 5000,
    indicatorSpeed: 280,
    cost: 2,
    effect: { kind: 'parry' },
  },
  {
    // defence, as the prototype's evade: the indicator spins faster; one blow misses. Free: no stamina
    name: 'Evade',
    limb: 'left-leg',
    cooldownMs: 3000,
    indicatorSpeed: 200,
    cost: 0,
    effect: { kind: 'evade' },
  },
  {
    // offence: land it on a limb and the indicator slows; tap as fast as you can until it leaves the zone,
    // every tap a free light hit. Good for breaking a technique
    name: 'Flurry',
    limb: 'right-leg',
    cooldownMs: 8000,
    effect: { kind: 'flurry', damage: 3, critDamage: 6, indicatorSpeed: 30 },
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
    music: 'knight',
    attacks: [
      { name: 'Snap', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 7 }] },
      { name: 'Swipe', hits: [{ offset: 0, width: 36, windupMs: 2800, damage: 10 }] },
    ],
    // no poses: there's no art for them yet
    techniques: [
      {
        name: 'Maul', limb: 'right-arm', startsAt: 10000, fillMs: 12000, breakDamage: 24, refillDelayMs: 8000,
        effect: {
          kind: 'attack',
          cooldownMs: 12000,
          attack: { name: 'Maul', hits: [{ offset: 0, width: 44, windupMs: 3200, damage: 18, weight: 'heavy' }] },
        },
      },
      {
        name: 'Bristle', limb: 'right-leg', startsAt: 22000, fillMs: 12000, breakDamage: 24, refillDelayMs: 8000,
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
    music: 'knight',
    attacks: [{ name: 'Needle Jab', hits: [{ offset: 0, width: 26, windupMs: 2000, damage: 10 }] }],
    // Needle Jab from the start; then Thousand Cuts, the ward and the cleave, the attacks woven in whenever
    // they're off cooldown. The ward shields the arm the cleave comes from: break the ward to get at the cleave
    techniques: [
      {
        name: 'Iron Ward', limb: 'left-arm', pose: 'thief-pose', startsAt: 10000, fillMs: 10000, breakDamage: 24, refillDelayMs: 10000,
        effect: { kind: 'ward', limbs: ['right-arm'] },
      },
      {
        name: 'Crescent Cleave', limb: 'right-arm', pose: 'thief-pose', startsAt: 20000, fillMs: 12000, breakDamage: 30, refillDelayMs: 10000,
        effect: {
          kind: 'attack',
          cooldownMs: 10000,
          attack: { name: 'Crescent Cleave', hits: [{ offset: 0, width: 40, windupMs: 3000, damage: 30, weight: 'heavy' }] },
        },
      },
      {
        // the first to come: three quick cuts around the ring
        name: 'Thousand Cuts', limb: 'left-leg', pose: 'thief-pose', startsAt: 5000, fillMs: 10000, breakDamage: 24, refillDelayMs: 10000,
        effect: {
          kind: 'attack',
          cooldownMs: 8000,
          attack: {
            name: 'Thousand Cuts',
            hits: [
              { offset: 0, width: 20, windupMs: 2600, damage: 8 },
              { offset: 100, width: 20, windupMs: 3100, damage: 8 },
              { offset: 220, width: 20, windupMs: 3600, damage: 8 },
            ],
          },
        },
      },
      {
        // her defence: thorns, hurting the player while they hold the button (blocking or charging)
        name: 'Bramble Skin', limb: 'right-leg', pose: 'thief-pose', startsAt: 26000, fillMs: 12000, breakDamage: 24, refillDelayMs: 10000,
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
  /** A tap or hold without the stamina for it; a locked slot. */
  short: 'stamina-depleted',
  /** A light tap into a heavy attack. */
  tooHeavy: 'restriction-violated',
  /** Starting to block, and starting a charge. */
  block: 'block',
  charge: 'scan',
  /** A blow on a warded limb. */
  warded: 'block',
  /** A slot filling up. */
  infused: 'charged',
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

/** Enemy hits' color, on the ring and their countdown boxes; heavy ones are darker and thicker. */
export const ATTACK_COLOR = 0xe8505b;
export const HEAVY_ATTACK_COLOR = 0xa01830;
