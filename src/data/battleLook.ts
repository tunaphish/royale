/**
 * How the battle looks and sounds: the juice of each moment (an FX from
 * `data/fx.ts`, a sound, a shake), one-off sounds, colors and popup styles.
 * Presentation only: what the game is lives in `data/battle.ts`, and how long
 * a moment freezes the battle is `HIT_STOP_MS` there. `BattleStage` reads this.
 */
import type { OpeningTimes } from '../scenes/battle/opening';
import type { CloseUp } from '../stage/Stage';
import type { ImpactTiming } from '../fx/impactMotion';
import type { LensMotion } from '../fx/lensMotion';
import type { LeavesLook } from '../stage/Leaves';

/** A juice entry: maybe an FX where it happens, maybe a sound, maybe a shake (`shakePx` at its strongest, fading over `shakeMs`). */
export interface Juice {
  fx?: string;
  sound?: string;
  shakePx?: number;
  shakeMs?: number;
}

/**
 * What a landed blow looks like, besides its flare (`HIT_FLARE`): no sparks,
 * just the enemy shaking (`shakePx` at its strongest, fading
 * out over `shakeMs`). `charged` is a charge's blow.
 */
export const STRIKE_JUICE: Record<'hit' | 'crit' | 'charged', Juice> = {
  hit: { shakePx: 6, shakeMs: 220 },
  crit: { fx: 'crit-jolt', shakePx: 14, shakeMs: 380 },
  charged: { fx: 'crit-jolt', shakePx: 18, shakeMs: 420 },
};

/** How long the enemy looks hurt, in ms, for art that can (`face` in `data/rigs/`): from a blow, a crit or a charged one, and being staggered or dazed. */
export const HURT_FACE_MS = { hit: 450, big: 700, stagger: 1100 } as const;

/** How long the enemy looks like its blow landed, in ms, once it has hurt the player, for art that can (`landed` in `data/rigs/`). */
export const LANDED_FACE_MS = 1100;

/** The light behind the enemy in every fight, outlining it: an FX from `data/fx.ts`. */
export const RIM_FX = 'rim-light';

/** The mood every fight is in (`data/lighting.ts`), wherever it is: the enemy mostly in shadow. */
export const BATTLE_MOOD = 'duel';

/**
 * How a close-up stands in a fight: further back than in stories (`CLOSE_UP` in
 * `stage/Stage.ts`), leaving room around the enemy for FX, its hair just
 * touching its HP bar. Its art's cut bottom edge is just under the HUD: smaller, and it shows.
 */
export const FIGHT_CLOSE_UP: CloseUp = { head: 0.255, face: 0.32 };

/**
 * The light that follows the indicator, sweeping over the enemy, in two
 * steps: with the shadow, a face is three flat tones (dark, lit, bright) that
 * turn as it goes round. Blows don't add to it.
 */
export const INDICATOR_LIGHT = { color: '#ffc896', intensity: 1.35, radius: 460, height: 0.25, bands: 2 } as const;

/**
 * A fight's opening: the enemy in the dark (`dark`, a mood), its technique
 * lighting the stage (`lightMs`), the ring drawing itself, the indicator
 * catching fire, then a held breath. The last beat starts everything at once:
 * the fight, the indicator moving, the controls and the song.
 */
export const OPENING = {
  dark: 'unlit',
  lightMs: 450,
  times: { eyes: 900, technique: 1300, ring: 2000, ignite: 2800, fight: 3700 } satisfies OpeningTimes,
  sounds: { technique: 'magic', ring: 'ring-draw', ignite: 'ignite' },
  /** The flame's crackle, turned up: it's a quiet recording, and long, so only its start. */
  flame: { key: 'fire', seconds: 2, volume: 4 },
  shake: { shakePx: 6, shakeMs: 300 },
  /** Where the fights' song (`bentley`) comes in, in ms: past the silence at its start, so it hits as the fight starts. */
  songFromMs: 215,
} as const;

/** The indicator catching fire: its burst, and its light flaring by this share, settling over `ms`. */
export const IGNITE_JUICE: Juice = { fx: 'ignite' };
export const IGNITE_FLARE = { share: 0.9, ms: 500 } as const;

/** The sigil the ring is part of. It's the player's power, so it's the same gray whoever they fight, never the enemy's color: its color, how solid it is, and how long it takes to draw itself. */
export const RING_SIGIL = { color: '#a3a3a3', strength: 0.42, drawMs: 800 } as const;

/** The leaves close to the viewer in every fight, out of focus: the ring's light and every FX catch their edges. */
export const FIGHT_LEAVES: LeavesLook = {
  art: 'layers/sakura',
  spread: 1.3,
  blur: 0.004,
  sway: 0.03,
  swayMs: 5200,
  // mostly in shadow: a light shows through only the leaves near it, and catches their edges further out
  backlit: { fill: 0, translucency: 0.55, rim: 1.1, rimWidth: 2 },
};

/**
 * The flare a blow leaves on the ring where it landed: full for `holdMs`, then
 * fading over `fadeMs`. It's drawn on the ring only and lights nothing. `big`
 * is a crit's, a charge's or Magic's.
 */
export const HIT_FLARE = {
  hit: { holdMs: 180, fadeMs: 520 },
  big: { holdMs: 280, fadeMs: 720 },
} as const;

/** What getting hit looks and sounds like: an FX where the blow lands, a sound. */
export const HURT_JUICE: Record<'hurt' | 'blocked', Juice> = {
  hurt: { fx: 'player-hurt', sound: 'debuff' },
  blocked: { fx: 'guard-hit', sound: 'block' },
};

/**
 * What answering a blow looks like: the arc flashes, an FX where it would have
 * landed, a sound. A parry and sweep also shake the enemy.
 */
export const DEFEND_JUICE: Record<'parry' | 'evade' | 'sweep', Juice> = {
  parry: { fx: 'parry-clash', sound: 'block', shakePx: 10, shakeMs: 300 },
  evade: { fx: 'evade-dash', sound: 'window-advance' },
  sweep: { fx: 'parry-clash', sound: 'bomb', shakePx: 12, shakeMs: 350 },
};

/** The enemy picking a technique between rounds: an FX at the ring's top. */
export const CAST_JUICE: Juice = { fx: 'rank-up' };

/**
 * Charging bends the stage like a fisheye lens round the ring's middle, more
 * and more as it builds, and it springs back as it's let go. `reach` is the
 * lens's radius in ring radiuses. Off with reduced motion.
 */
export const CHARGE_LENS: LensMotion & { reach: number } = { bulge: 0.5, curve: 2, reach: 1.1, spring: { speed: 4, damping: 0.45 } };

/**
 * The impact frame on the player's biggest moments (`impactOf`): the stage in
 * two flat colors with speed lines from where it hit, swapped once, then color
 * again. A stagger's is tinted. Anything on the stage brighter than `cutoff` is
 * paper. As long as `HIT_STOP_MS.big`. Off with reduced motion.
 */
export const IMPACT: ImpactTiming & { cutoff: number; looks: Record<'blow' | 'stagger', { ink: string; paper: string }> } = {
  holdMs: 100,
  flipMs: 50,
  apartMs: 1000,
  cutoff: 0.2,
  looks: {
    blow: { ink: '#000000', paper: '#ffffff' },
    stagger: { ink: '#2a0618', paper: '#ffb0cc' },
  },
};

/** The enemy healing: green crosses flash up over the whole stage. */
export const HEAL_JUICE: Juice = { fx: 'heal' };

/** One-off sounds, by what plays them. */
export const SOUNDS = {
  /** A blow landing, and one that found nothing. */
  strike: 'attack',
  miss: 'menu-exit',
  /** Raising a guard (a block), and starting a charge. */
  guard: 'block',
  charge: 'scan',
  /** A sprint starting, and cut short by being locked out. */
  sprint: 'window-advance',
  sprintEnd: 'stamina-depleted',
  /** A technique taking over the action button (a sound that starts at once: `action-ready` lags), and being unselected. */
  commit: 'choice-select',
  uncommit: 'menu-exit',
  /** The enemy picking a technique between rounds. */
  enemyPick: 'magic',
  /** The enemy's stance broken, or its rest interrupted. */
  enemyBroken: 'vow-stopped',
  /** Holding the button into thorns. */
  thorns: 'slime-noise',
  /** The enemy taking a stance, and parrying a blow in it. */
  stance: 'smirk',
  parried: 'block',
  /** A draw announced: the sheathe before it (placeholder: no sheathe sound yet). */
  sheathe: 'window-advance',
  /** The ATB bar overspent: locked out; and the button pressed while locked. */
  overspent: 'stamina-depleted',
  /** The enemy sitting down to rest, and getting up. */
  rest: 'hangout',
  /** A turning cut jumping round the ring. */
  turn: 'window-advance',
  /** A cast interrupted by a blow (placeholder: the stance-broken sound). */
  interrupt: 'vow-stopped',
  /** A cast's ward broken by a blow (placeholder: the block sound). */
  wardBreak: 'block',
  /** The player starting to cast a spell, the spell cast, and broken by losing HP. */
  cast: 'magic',
  castReady: 'action-ready',
  fizzle: 'vow-broken',
  /** The enemy's plate put back by a replating cast. */
  replate: 'block',
  /** A curse put back on the player (the witch's): its sigil going up. */
  curse: 'restriction-violated',
};

/** Magic landing: the enemy shaken (and a flash where the plate came off). */
export const SUNDER_JUICE: Juice = { sound: 'bomb', shakePx: 12, shakeMs: 350 };

/** A crit on a draw: petals scatter where it was cut off, and the enemy reels. */
export const STAGGER_JUICE: Juice = { fx: 'petal-burst', sound: 'bomb', shakePx: 16, shakeMs: 450 };

/** Enemy hits' color on the ring; big ones (`BIG_HIT` damage or more) are darker and thicker. */
export const ATTACK_COLOR = 0xe8505b;
/** A hit this hard or harder is drawn big: thicker, darker, its countdown marked. Only a look: what it costs is its damage. */
export const BIG_HIT = 30;
export const HEAVY_ATTACK_COLOR = 0xa01830;
/** A cast's arc (magic: only a blow interrupts it), violet so it never reads as a cut to evade or block. */
export const CAST_COLOR = 0x9b6bff;
/** A shadow's hits (an echo: the thief's Shadow Partner), cuts and casts: a muted rose (violet for a cast), dimmer than her own blows but clear on a dark stage. */
export const SHADOW_ATTACK_COLOR = 0x9a4060;
export const SHADOW_CAST_COLOR = 0x6a4cb8;
/** A cast's ward (the mage's Arcane Ward): a pale shell around the part of its arc it covers, until it's broken. */
export const WARD_COLOR = 0xeee6ff;
/** The enemy's wells (the mage's Gravity Well), where the indicator slows: a teal band, clear of casts' violet. */
export const WELL_COLOR = 0x3aa6a0;

/**
 * The witch's curses, by curse: their sigils on the ring, the flash as one
 * goes back up, and the slots they mark (Jinx Block's, Muddle the casts';
 * Leaden greys the ATB bars). Lead grey, a sour green, a crimson.
 */
export const CURSE_COLORS = { leaden: 0x8ea4d2, jinx: 0xb8c43a, muddle: 0xd0417e } as const;

/** Ring flash colors: a blow landing, a crit, a hurt, a guard, an evade, a parry. */
export const FLASH = {
  hit: 0xf7f6f2,
  crit: 0xffd25e,
  hurt: 0xff2a3c,
  guard: 0x4ea8de,
  evade: 0x7fd38a,
  parry: 0xf7f6f2,
  /** A cast interrupted by a blow. */
  interrupt: 0xc9a8ff,
  /** A cast's ward broken. */
  ward: 0xeee6ff,
  /** Plate broken by Sunder, or put back by a replating cast; a sigil lifted by Sunder. */
  plate: 0x9fb4c8,
};

/**
 * Popup styles: short text over the stage ("CRIT 20!", "EVADE", "-12"),
 * drawn in Phaser. `motion`: `rise` floats up and fades; `slam` lands big and
 * tilted, then rises; `jolt` shakes in, then sinks; `dash` slides across.
 */
export type PopupStyle = 'hit' | 'crit' | 'miss' | 'avoid' | 'parry' | 'hurt' | 'block' | 'broken' | 'heal';
export const POPUPS: Record<PopupStyle, { color: string; size: number; motion: 'rise' | 'slam' | 'jolt' | 'dash'; glow?: string }> = {
  hit: { color: '#fdfcfa', size: 28, motion: 'rise' },
  crit: { color: '#ffd25e', size: 36, motion: 'slam' },
  miss: { color: '#9a9a9a', size: 24, motion: 'rise' },
  avoid: { color: '#7fd38a', size: 30, motion: 'dash' },
  parry: { color: '#fdfcfa', size: 34, motion: 'slam', glow: '#4ea8de' },
  hurt: { color: '#ff4d5e', size: 32, motion: 'jolt' },
  block: { color: '#4ea8de', size: 24, motion: 'rise' },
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
