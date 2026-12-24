import { ANNOUNCE_MS } from '../../data/battle';
import { BATTLE_TEXT } from '../../data/battleText';
import type { Duel } from './duel';
import type { CurseKind } from './effects';
import type { Arc, Zone } from './ring';

/**
 * How the duel looks, worked out from it: where the ring sits, which
 * announcement shows and how much of it has typed out, the enemy's
 * open zones and what lies on the ring. Pure, so it's tested on its own; the scene copies it into the store
 * each frame (`BattleView` and `BattleStage` read it there).
 *
 * Phones stutter on garbage, so `BattleViewModel.update` allocates nothing on
 * a frame where nothing changed: it keeps its objects and changes their
 * fields. (Hits' countdowns are drawn on their arcs by the ring.)
 */

/** The share of an announcement's time its name types out in, at most: long names type faster. */
export const ANNOUNCE_TYPING_SHARE = 0.6;

/** Ring angles (degrees, clockwise from the top) to screen radians (clockwise from the right). */
export const ringRadians = (angle: number): number => ((angle - 90) * Math.PI) / 180;

/**
 * Where the ring sits on a stage of `width` × `height` pixels (the part in
 * view, above the message box): just below the middle, around a close-up's
 * face (`FIGHT_CLOSE_UP` in `data/battleLook.ts`), clear of the title and the
 * announcement under it.
 */
export const ringGeometry = (width: number, height: number): { x: number; y: number; radius: number } => ({
  x: width / 2,
  y: height * 0.534375,
  radius: Math.min(width, height) * 0.34,
});

/**
 * A point at `angle`, `beyond` pixels outside the ring (inside if negative),
 * as fractions of a stage of `width` × `height` pixels.
 */
export const ringPlace = (angle: number, beyond: number, width: number, height: number): { x: number; y: number } => {
  const ring = ringGeometry(width, height);
  const a = ringRadians(angle);
  const r = ring.radius + beyond;
  return { x: (ring.x + Math.cos(a) * r) / width, y: (ring.y + Math.sin(a) * r) / height };
};

/** A curse's sigil on the ring: Magic on it lifts the curse. */
export interface Sigil extends Arc {
  curse: CurseKind;
}

/** What's on the ring besides the hits: the enemy's open zones, armor's bands, thorns, wells, and whether a stance is up. */
export interface RingLook {
  /** The enemy's open hit zones, with their crit bands. */
  zones: readonly Zone[];
  /** Where armor lies on the ring. */
  armor: Arc[];
  /** Where thorns lie on the ring. */
  thorns: Arc[];
  /** Where the enemy's wells lie on the ring (the indicator slows in them). */
  wells: Arc[];
  /** The enemy's curses' sigils on the ring (the witch's), each with its curse. */
  sigils: Sigil[];
  stance: boolean;
  /** Goes up whenever any of the above changes, so the ring redraws only then. */
  version: number;
}

/**
 * What's announced at the top of the stage: an attack (a draw's stays up
 * while it's hidden), or a stance or rest (shown while it lasts).
 */
export type AnnounceKind = 'attack' | 'stance';

export interface Announcement {
  name: string | null;
  kind: AnnounceKind;
  /** How many letters of `name` have typed out. */
  revealed: number;
}

/**
 * The announcement at the top: the attack announced, else a technique under
 * way (a stance, a rest: its module's `shown`), else a pattern whose hits are
 * still coming, else a hidden draw, none once the round is over; its name typing out on the battle clock at `letterMs` a letter, or
 * faster, so it's out within `ANNOUNCE_TYPING_SHARE` of its time.
 */
export function announcementOf(duel: Duel, letterMs: number, into: Announcement): Announcement {
  const { enemy, clock } = duel;
  into.name = null;
  into.kind = 'attack';
  into.revealed = 0;
  if (duel.result) return into;
  const { loadout } = enemy;
  let at = 0;
  const ms = ANNOUNCE_MS;
  // staggered: said at the top for as long as it lasts
  if (enemy.staggeredUntil !== null) {
    into.name = BATTLE_TEXT.staggered;
    into.kind = 'stance';
    at = enemy.staggeredAt;
  }
  if (enemy.announced && !into.name) {
    into.name = enemy.announced.attack.name;
    at = enemy.announced.at;
  }
  // a technique under way (a stance, a rest): shown for as long as it lasts
  for (let i = 0; i < loadout.length && !into.name; i++) {
    const shown = enemy.shown(i);
    if (!shown) continue;
    into.name = loadout[i].name;
    into.kind = 'stance';
    at = shown.at;
  }
  // a pattern: its name stays up while its hits are coming
  const pattern = into.name ? null : patternHit(duel);
  if (pattern) {
    into.name = pattern.name;
    at = pattern.announcedAt;
  }
  // a draw: its name stays up, typed out, while its hit is hidden
  const drawn = into.name ? null : hiddenHit(duel);
  if (drawn) {
    into.name = drawn.name;
    at = drawn.shownAt - ms;
  }
  if (!into.name) return into;
  const perLetter = Math.min(letterMs, (ms * ANNOUNCE_TYPING_SHARE) / into.name.length);
  into.revealed = Math.min(into.name.length, Math.max(0, Math.floor((clock - at) / perLetter)));
  return into;
}

/** What `castChannel` needs of a hit. */
type Channelled = { cast: boolean; shadow: boolean; answered: boolean; landed: boolean; revealAt: number; landsAt: number };

/** How far the enemy's own cast on the ring is, 0 to 1 (the furthest, if it has several), or null when it isn't casting. */
export function castChannel(hits: readonly Channelled[], clock: number): number | null {
  let furthest: number | null = null;
  for (const hit of hits) {
    if (!hit.cast || hit.shadow || hit.answered || hit.landed || clock < hit.revealAt) continue;
    const share = Math.min(1, (clock - hit.revealAt) / Math.max(1, hit.landsAt - hit.revealAt));
    if (furthest === null || share > furthest) furthest = share;
  }
  return furthest;
}

/** The pattern whose hits are still coming, if any. */
const patternHit = (duel: Duel) => duel.hits.find((hit) => hit.pattern && !hit.answered && !hit.landed)?.pattern ?? null;

/** A hit still coming that's hidden (a draw before its last moments), if any. */
const hiddenHit = (duel: Duel) => duel.hits.find((hit) => !hit.pattern && !hit.answered && !hit.landed && duel.clock < hit.revealAt) ?? null;

/** The duel as it looks, kept up to date by `update`. Its objects are made once and changed in place. */
export class BattleViewModel {
  readonly look: RingLook;
  readonly announcement: Announcement = { name: null, kind: 'attack', revealed: 0 };

  constructor(
    private readonly duel: Duel,
    /** How long a letter of an announcement takes, at most (the story's typing speed). */
    private readonly letterMs: number,
  ) {
    const { enemy } = duel;
    // armor's bands and thorns are placed when the round starts, and stay put; plate can be broken and put back
    this.look = { zones: enemy.zones, armor: this.arcsOf('armor', 'plate'), thorns: this.arcsOf('thorns'), wells: this.arcsOf('well'), sigils: this.sigils(), stance: false, version: 0 };
    this.lookVersion = enemy.lookVersion;
    this.updateLook();
  }

  /** The enemy's `lookVersion` the ring's armor and thorns were last read at. */
  private lookVersion: number;

  /** What the enemy's techniques of these kinds have on the ring. Plate is drawn as armor, on the zones it covers. */
  private arcsOf(...kinds: string[]): Arc[] {
    const { enemy } = this.duel;
    return enemy.techniques.flatMap((state, i) => (kinds.includes(enemy.loadout[i].effect.kind) ? state.arcs : []));
  }

  /** The curses' sigils up now, each with its curse. */
  private sigils(): Sigil[] {
    const { enemy } = this.duel;
    return enemy.techniques.flatMap((state, i) => {
      const { effect } = enemy.loadout[i];
      return effect.kind === 'curse' ? state.arcs.map((arc) => ({ ...arc, curse: effect.curse.kind })) : [];
    });
  }

  /** Brings everything up to date with the duel. */
  update(): void {
    this.updateLook();
    announcementOf(this.duel, this.letterMs, this.announcement);
  }

  private updateLook(): void {
    const { duel, look } = this;
    let changed = false;
    // the zones are fixed for the round; they clear when it's over
    const zones = duel.result ? [] : duel.enemy.zones;
    if (look.zones !== zones && !(zones.length === 0 && look.zones.length === 0)) {
      look.zones = zones;
      changed = true;
    }
    // plate broken or put back mid-round: read the ring's arcs again (rare, so allocating then is fine)
    if (duel.enemy.lookVersion !== this.lookVersion) {
      this.lookVersion = duel.enemy.lookVersion;
      look.armor = this.arcsOf('armor', 'plate');
      look.thorns = this.arcsOf('thorns');
      look.wells = this.arcsOf('well');
      look.sigils = this.sigils();
      changed = true;
    }
    const stance = duel.enemy.stanceUp !== null;
    if (look.stance !== stance) changed = true;
    look.stance = stance;
    if (changed) look.version += 1;
  }
}
