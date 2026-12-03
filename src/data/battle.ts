/**
 * Battle tuning, as plain data. Angles are degrees clockwise from the top of
 * the ring; speeds are degrees per second; times are ms.
 */

export const PLAYER_HEALTH = 100;

/**
 * The ATB gauge: whole bars that fill one after another. Actions cost bars,
 * paid when they're picked. Picking one with too few bars still works, and
 * puts the gauge below zero: nothing can be picked until it climbs back, and
 * blows that land hurt more.
 */
export const ATB = {
  /** Bars in the gauge. */
  bars: 3,
  /** What a fight starts with, in bars. */
  start: 0,
  /** How long one bar takes to fill, below zero too. */
  secondsPerBar: 2.5,
  /** Refilling waits this long after bars are spent. */
  pauseMs: 500,
  /** Blows that land while the gauge is below zero do this many times their damage. */
  debtDamage: 2,
};

/** Sound key played when a strike, evade or parry misses. */
export const MISS_SOUND = 'menu-exit';

/**
 * What a landed strike looks like: an FX from `data/fx.ts` played where it hit,
 * a freeze-frame, and the enemy shaking (`shakePx` at its strongest, fading
 * out over `shakeMs`).
 */
export const STRIKE_JUICE = {
  hit: { fx: 'strike-spark', hitStopMs: 45, shakePx: 6, shakeMs: 220 },
  crit: { fx: 'crit-burst', hitStopMs: 120, shakePx: 14, shakeMs: 380 },
};

/** What getting hit looks and sounds like: an FX from `data/fx.ts` where the blow lands, a freeze-frame, a sound. */
export const HURT_JUICE = {
  hurt: { fx: 'player-hurt', hitStopMs: 80, sound: 'debuff' },
  blocked: { fx: 'guard-hit', hitStopMs: 40, sound: 'block' },
};

/**
 * What answering a blow looks like: the arc flashes, an FX from `data/fx.ts`
 * where it would have landed, a freeze-frame, a sound. A parry also shakes the
 * enemy, like a strike.
 */
export const DEFEND_JUICE = {
  evade: { fx: 'evade-dash', hitStopMs: 30, sound: 'window-advance' },
  parry: { fx: 'parry-clash', hitStopMs: 110, sound: 'block', shakePx: 10, shakeMs: 300 },
};

/** Sound key played when an action is picked below zero ATB, or a block started with none. */
export const SHORT_SOUND = 'stamina-depleted';

/** How fast the indicator spins with no action readied. */
export const IDLE_SPEED = 80;

/** How long a guard break (blocking until the ATB runs out) leaves the player unable to act. */
export const GUARD_BREAK_MS = 1000;

export type ActionId = 'strike' | 'evade' | 'parry' | 'block';

interface ActionBase {
  name: string;
  /** Indicator speed while this action is readied. */
  speed: number;
}

/** Tapped. Costs `cost` bars when picked, hit or miss. */
export interface StrikeAction extends ActionBase {
  kind: 'strike';
  cost: number;
  damage: number;
  critDamage: number;
}

/** Tapped inside an incoming attack's arc to take no damage from it. Costs `cost` bars when picked. */
export interface EvadeAction extends ActionBase {
  kind: 'evade';
  cost: number;
}

/** Like evade, and reflects part of the attack's damage back. A parry that lands gives its `cost` back. */
export interface ParryAction extends ActionBase {
  kind: 'parry';
  cost: number;
  /** Fraction of the parried hit's damage dealt to the enemy. */
  reflect: number;
}

/** Held. Free to pick; drains bars while held and takes a flat amount off every blow that lands. */
export interface BlockAction extends ActionBase {
  kind: 'block';
  costPerSecond: number;
  /** Damage taken off each blow; blows this weak or weaker do nothing. */
  reduction: number;
}

export type ActionDef = StrikeAction | EvadeAction | ParryAction | BlockAction;

/** The four action slots, in order. */
export const ACTIONS: Record<ActionId, ActionDef> = {
  strike: { kind: 'strike', name: 'Strike', speed: 120, cost: 1, damage: 8, critDamage: 20 },
  evade: { kind: 'evade', name: 'Evade', speed: 200, cost: 1 },
  parry: { kind: 'parry', name: 'Parry', speed: 280, cost: 2, reflect: 0.5 },
  block: { kind: 'block', name: 'Block', speed: 120, costPerSecond: 1, reduction: 6 },
};

export const ACTION_ORDER: ActionId[] = ['strike', 'evade', 'parry', 'block'];

/**
 * A body zone on the ring: hit anywhere in `width`, centered on `angle`; crit
 * in its last `critWidth` degrees clockwise, the end the indicator reaches
 * last, so holding out for a crit risks a miss.
 */
export interface ZoneDef {
  name: string;
  angle: number;
  width: number;
  critWidth: number;
}

export const ZONES: ZoneDef[] = [
  // small and hard to hit
  { name: 'head', angle: 0, width: 10, critWidth: 5 },
  { name: 'left leg', angle: 215, width: 10, critWidth: 5 },
  // easy to hit, hard to crit
  { name: 'right arm', angle: 65, width: 20, critWidth: 4 },
  { name: 'left arm', angle: 295, width: 20, critWidth: 4 },
  // the open one
  { name: 'right leg', angle: 145, width: 20, critWidth: 8 },
];

/** One blow of an enemy action: an arc on the ring, with a countdown box beside it, that lands `windupMs` after it appears. */
export interface HitDef {
  /** Shown in its countdown box; the action's name if left out. */
  name?: string;
  /** Degrees from where the attack is aimed (a random zone). */
  offset: number;
  width: number;
  windupMs: number;
  damage: number;
}

/** A named enemy action, announced at the top of the stage. Its hits can be on the ring at once. */
export interface EnemyAttackDef {
  name: string;
  hits: HitDef[];
}

export interface EnemyDef {
  name: string;
  /** Character art key, as `#enter` takes it. */
  character: string;
  /** Background key, as `#bg` takes it. */
  background: string;
  health: number;
  attacks: EnemyAttackDef[];
  /**
   * Pacing, never shown to the player: actions come in rounds of `actions`
   * (one at a time, `gapMs` apart), then the enemy rests for `restMs` so the
   * player can breathe. Each range is picked from at random.
   */
  rounds: { actions: [number, number]; gapMs: [number, number]; restMs: [number, number] };
  /** How long into the fight before the first action, picked from at random. */
  openingMs: [number, number];
  /**
   * How long an action is announced before its hits appear on the ring. Its
   * name types out in the enemy's voice (`data/characters.ts`) in the first part of it.
   */
  announceMs: number;
  /** Song key, looped during the fight. */
  music: string;
}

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
    music: 'knight',
    attacks: [
      { name: 'Maul', hits: [{ offset: 0, width: 44, windupMs: 3200, damage: 14 }] },
      { name: 'Snap', hits: [{ offset: 0, width: 28, windupMs: 2200, damage: 7 }] },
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
    music: 'knight',
    attacks: [
      { name: 'Crescent Cleave', hits: [{ offset: 0, width: 40, windupMs: 3400, damage: 25 }] },
      { name: 'Needle Jab', hits: [{ offset: 0, width: 26, windupMs: 2000, damage: 10 }] },
      {
        name: 'Thousand Cuts',
        hits: [
          { offset: 0, width: 20, windupMs: 2600, damage: 6 },
          { offset: 100, width: 20, windupMs: 3100, damage: 6 },
          { offset: 220, width: 20, windupMs: 3600, damage: 6 },
        ],
      },
    ],
  },
};

/** Enemy hits' color, on the ring and their countdown boxes. */
export const ATTACK_COLOR = 0xe8505b;
