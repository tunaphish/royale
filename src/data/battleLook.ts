/**
 * How the battle looks and sounds: the juice of each moment (an FX from
 * `data/fx.ts`, a sound, a shake), one-off sounds, colors and popup styles.
 * Presentation only: what the game is lives in `data/battle.ts`, and how long
 * a moment freezes the battle is `HIT_STOP_MS` there. `BattleStage` reads this.
 */

/** A juice entry: an FX where it happens, maybe a sound, maybe a shake (`shakePx` at its strongest, fading over `shakeMs`). */
export interface Juice {
  fx: string;
  sound?: string;
  shakePx?: number;
  shakeMs?: number;
}

/**
 * What a landed blow looks like: an FX from `data/fx.ts` played where it hit,
 * and the enemy shaking (`shakePx` at its strongest, fading
 * out over `shakeMs`). `charged` is a charge's blow.
 */
export const STRIKE_JUICE: Record<'hit' | 'crit' | 'charged', Juice> = {
  hit: { fx: 'strike-spark', shakePx: 6, shakeMs: 220 },
  crit: { fx: 'crit-burst', shakePx: 14, shakeMs: 380 },
  charged: { fx: 'crit-burst', shakePx: 18, shakeMs: 420 },
};

/** What getting hit looks and sounds like: an FX where the blow lands, a sound. */
export const HURT_JUICE: Record<'hurt' | 'blocked', Juice> = {
  hurt: { fx: 'player-hurt', sound: 'debuff' },
  blocked: { fx: 'guard-hit', sound: 'block' },
};

/**
 * What answering a blow looks like: the arc flashes, an FX where it would have
 * landed, a sound. A clash, parry and sweep also shake the enemy.
 */
export const DEFEND_JUICE: Record<'clash' | 'parry' | 'evade' | 'sweep', Juice> = {
  clash: { fx: 'parry-clash', sound: 'block', shakePx: 6, shakeMs: 200 },
  parry: { fx: 'parry-clash', sound: 'block', shakePx: 10, shakeMs: 300 },
  evade: { fx: 'evade-dash', sound: 'window-advance' },
  sweep: { fx: 'parry-clash', sound: 'bomb', shakePx: 12, shakeMs: 350 },
};

/** What shattering a limb between rounds looks like: an FX on the player's side (low in the stage), a sound. */
export const SHATTER_JUICE: Juice = { fx: 'heal-burst', sound: 'vow-broken' };

/** The enemy picking a technique between rounds: an FX on its limb. */
export const CAST_JUICE: Juice = { fx: 'rank-up' };

/** One-off sounds, by what plays them. */
export const SOUNDS = {
  /** A blow that found nothing. */
  miss: 'menu-exit',
  /** The button pressed with nothing on it. */
  empty: 'stamina-depleted',
  /** Raising a guard (a block, a shield), and starting a charge. */
  guard: 'block',
  charge: 'scan',
  /** A sprint starting, and running its gauge dry. */
  sprint: 'window-advance',
  sprintEnd: 'stamina-depleted',
  /** A blow on a warded limb. */
  warded: 'block',
  /** Taking a technique offered between rounds. */
  took: 'charged',
  /** A technique taking over the action button, and being unselected. */
  commit: 'action-ready',
  uncommit: 'menu-exit',
  /** The enemy picking a technique between rounds. */
  enemyPick: 'magic',
  /** An enemy technique broken. */
  enemyBroken: 'vow-stopped',
  /** Holding the button into thorns. */
  thorns: 'slime-noise',
  /** The enemy taking a stance, and parrying a blow in it. */
  stance: 'smirk',
  parried: 'block',
  /** A draw announced: the sheathe before it (placeholder: no sheathe sound yet). */
  sheathe: 'window-advance',
  /** A blow read and caught. */
  caught: 'block',
  /** A rush starting. */
  rush: 'battle-start',
  /** The enemy sitting down to rest, and getting up. */
  rest: 'hangout',
  /** A turning cut jumping round the ring. */
  turn: 'window-advance',
};

/** A crit on a draw: petals scatter where it was cut off, and the enemy reels. */
export const STAGGER_JUICE: Juice = { fx: 'petal-burst', sound: 'bomb', shakePx: 16, shakeMs: 450 };

/** Enemy hits' color, on the ring and their countdown boxes; big ones (`BIG_HIT` damage or more) are darker and thicker. */
export const ATTACK_COLOR = 0xe8505b;
/** A hit this hard or harder is drawn big: thicker, darker, its countdown marked. Only a look: what it costs is its damage. */
export const BIG_HIT = 20;
export const HEAVY_ATTACK_COLOR = 0xa01830;

/** Ring flash colors: a blow landing, a crit, a hurt, a guard, an evade, a clash. */
export const FLASH = {
  hit: 0xf7f6f2,
  crit: 0xffd25e,
  hurt: 0xff2a3c,
  guard: 0x4ea8de,
  evade: 0x7fd38a,
  clash: 0xf7f6f2,
};

/**
 * Popup styles: short text over the stage ("CRIT 20!", "EVADE", "-12"),
 * drawn in Phaser. `motion`: `rise` floats up and fades; `slam` lands big and
 * tilted, then rises; `jolt` shakes in, then sinks; `dash` slides across.
 */
export type PopupStyle = 'hit' | 'crit' | 'miss' | 'avoid' | 'parry' | 'hurt' | 'block' | 'clash' | 'technique' | 'broken' | 'heal';
export const POPUPS: Record<PopupStyle, { color: string; size: number; motion: 'rise' | 'slam' | 'jolt' | 'dash'; glow?: string }> = {
  hit: { color: '#fdfcfa', size: 28, motion: 'rise' },
  crit: { color: '#ffd25e', size: 36, motion: 'slam' },
  miss: { color: '#9a9a9a', size: 24, motion: 'rise' },
  avoid: { color: '#7fd38a', size: 30, motion: 'dash' },
  parry: { color: '#fdfcfa', size: 34, motion: 'slam', glow: '#4ea8de' },
  hurt: { color: '#ff4d5e', size: 32, motion: 'jolt' },
  block: { color: '#4ea8de', size: 24, motion: 'rise' },
  clash: { color: '#fdfcfa', size: 30, motion: 'slam' },
  technique: { color: '#c58cff', size: 26, motion: 'slam' },
  broken: { color: '#ffd25e', size: 28, motion: 'slam' },
  heal: { color: '#7fd38a', size: 30, motion: 'rise' },
};

/** How long a popup lasts. */
export const POPUP_MS = 900;
/** How long the enemy's pose takes to fade in and out when it casts: quicker than a story's still. */
export const POSE_FADE_MS = 180;

/**
 * The enemy showing the technique it picked, after its talk between rounds:
 * the name types out at the top in its voice (`letterMs` a letter), holds for
 * `holdMs`, then it strikes its pose with the pick's sound and a burst on the
 * technique's limb for `poseMs`, and goes back to its plain art.
 */
export const REVEAL = { letterMs: 55, holdMs: 450, poseMs: 1600 };
