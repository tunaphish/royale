import { BIG_HIT } from '../../data/battleLook';
import type { Duel } from './duel';
import { critArc, type Arc } from './ring';
import { LIMB_ORDER, type LimbId } from './types';

/**
 * How the duel looks, worked out from it: where things sit beside the ring,
 * which announcement shows and how much of it has typed out, how the limbs
 * look. Pure, so it's tested on its own; the scene copies it into the store
 * each frame (`BattleView` and `BattleStage` read it there).
 *
 * Phones stutter on garbage, so `BattleViewModel.update` allocates nothing on
 * a frame where nothing changed: it keeps its objects and changes their
 * fields, and rebuilds the countdowns only when the hits on the ring change.
 */

/** Where a hit's countdown box sits from the ring, in stage pixels: inside it. */
export const MARKER_BEYOND = -38;
/** Where an enemy technique's badge sits from the ring, beside its limb: just outside. */
export const BADGE_BEYOND = 34;
/** The share of an announcement's time its name types out in, at most: long names type faster. */
export const ANNOUNCE_TYPING_SHARE = 0.6;

/** Ring angles (degrees, clockwise from the top) to screen radians (clockwise from the right). */
export const ringRadians = (angle: number): number => ((angle - 90) * Math.PI) / 180;

/** Where the ring sits on a stage of `width` × `height` pixels: centred on the upper middle, where the enemy's body is. */
export const ringGeometry = (width: number, height: number): { x: number; y: number; radius: number } => ({
  x: width / 2,
  y: height * 0.48,
  radius: Math.min(width, height) * 0.36,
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

/** A countdown box beside one incoming hit on the ring. */
export interface HitMarker {
  id: number;
  name: string;
  /** Big enough to be drawn big (`BIG_HIT`). */
  big: boolean;
  /** Where it sits, as fractions of the stage. */
  x: number;
  y: number;
  /** When it appeared and when its hit lands, in battle time. */
  shownAt: number;
  landsAt: number;
}

/** How the limbs look now: each one's crit band, whether it's warded or armored, and whether a stance is up. */
export interface LimbLook {
  crit: Record<LimbId, Arc>;
  warded: Record<LimbId, boolean>;
  armored: Record<LimbId, boolean>;
  stance: boolean;
  /** Goes up whenever any of the above changes, so the ring redraws only then. */
  version: number;
}

/** What's announced at the top of the stage: an attack, a technique being cast, or a stance taken (shown while it's up). */
export type AnnounceKind = 'attack' | 'technique' | 'stance';

export interface Announcement {
  name: string | null;
  kind: AnnounceKind;
  /** How many letters of `name` have typed out. */
  revealed: number;
}

/** An enemy technique's badge: whether it's online, its stacks (momentum), and where it sits (fractions of the stage). */
export interface BadgeView {
  online: boolean;
  stacks: number;
  x: number;
  y: number;
}

const byLimb = <T>(value: (limb: LimbId) => T): Record<LimbId, T> =>
  Object.fromEntries(LIMB_ORDER.map((limb) => [limb, value(limb)])) as Record<LimbId, T>;

/** Three decimals is finer than a pixel and keeps React from re-rendering on float noise. */
const round = (n: number): number => Math.round(n * 1000) / 1000;

/**
 * The announcement at the top: the technique being cast, else the attack
 * announced, else the stance (shown while it's up), none once the fight is
 * over; its name typing out on the battle clock at `letterMs` a letter, or
 * faster, so it's out within `ANNOUNCE_TYPING_SHARE` of its time.
 */
export function announcementOf(duel: Duel, letterMs: number, into: Announcement): Announcement {
  const { enemy, clock } = duel;
  const def = duel.rules.enemy;
  into.name = null;
  into.kind = 'attack';
  into.revealed = 0;
  if (duel.result) return into;
  let at = 0;
  let ms = def.announceMs;
  if (enemy.casting) {
    into.name = def.techniques[enemy.casting.index].name;
    into.kind = 'technique';
    at = enemy.casting.at;
    ms = def.castMs;
  } else if (enemy.announced) {
    into.name = enemy.announced.attack.name;
    at = enemy.announced.at;
  } else if (enemy.stance) {
    into.name = def.techniques[enemy.stance.index].name;
    into.kind = 'stance';
    at = enemy.stance.at;
  }
  if (!into.name) return into;
  const perLetter = Math.min(letterMs, (ms * ANNOUNCE_TYPING_SHARE) / into.name.length);
  into.revealed = Math.min(into.name.length, Math.max(0, Math.floor((clock - at) / perLetter)));
  return into;
}

/**
 * The duel as it looks, kept up to date by `update`. Its objects are made
 * once and changed in place; `markers` is replaced only when the hits it
 * counts down to (or the stage's size) change.
 */
export class BattleViewModel {
  readonly look: LimbLook;
  readonly announcement: Announcement = { name: null, kind: 'attack', revealed: 0 };
  /** One per enemy technique, in its order. */
  readonly badges: BadgeView[];
  markers: HitMarker[] = [];

  private size = { width: 0, height: 0 };

  constructor(
    private readonly duel: Duel,
    /** How long a letter of an announcement takes, at most (the story's typing speed). */
    private readonly letterMs: number,
  ) {
    const { limbs, enemy } = duel.rules;
    this.look = {
      // crit bands never change: worked out once
      crit: byLimb((limb) => critArc(limbs[limb])),
      warded: byLimb(() => false),
      armored: byLimb(() => false),
      stance: false,
      version: 0,
    };
    this.badges = enemy.techniques.map(() => ({ online: false, stacks: 0, x: 0, y: 0 }));
    this.updateLook();
  }

  /** Brings everything up to date with the duel, on a stage `width` × `height` pixels (0 before it's laid out). */
  update(width: number, height: number): void {
    const resized = width !== this.size.width || height !== this.size.height;
    if (resized) {
      this.size.width = width;
      this.size.height = height;
    }
    this.updateLook();
    announcementOf(this.duel, this.letterMs, this.announcement);
    this.updateBadges(resized);
    // what sits beside the ring needs the stage's size: none before its first layout
    if (width && height && (resized || this.hitsChanged())) this.markers = this.buildMarkers();
  }

  private updateLook(): void {
    const { duel, look } = this;
    let changed = false;
    for (const limb of LIMB_ORDER) {
      const warded = duel.isWarded(limb);
      const armored = duel.enemy.armor(limb) > 0;
      if (look.warded[limb] !== warded || look.armored[limb] !== armored) changed = true;
      look.warded[limb] = warded;
      look.armored[limb] = armored;
    }
    const stance = duel.enemy.stanceUp !== null;
    if (look.stance !== stance) changed = true;
    look.stance = stance;
    if (changed) look.version += 1;
  }

  private updateBadges(resized: boolean): void {
    const { techniques } = this.duel.rules.enemy;
    const { width, height } = this.size;
    techniques.forEach((def, i) => {
      const badge = this.badges[i];
      badge.online = this.duel.enemy.techniques[i].online;
      badge.stacks = def.effect.kind === 'momentum' ? this.duel.enemy.momentum : 0;
      if (resized && width && height) {
        const at = ringPlace(this.duel.rules.limbs[def.limb].angle, BADGE_BEYOND, width, height);
        badge.x = round(at.x);
        badge.y = round(at.y);
      }
    });
  }

  /** Whether the hits still coming differ from the countdowns shown. */
  private hitsChanged(): boolean {
    let shown = 0;
    for (const hit of this.duel.hits) {
      if (hit.answered || hit.landed) continue;
      if (this.markers[shown]?.id !== hit.id) return true;
      shown += 1;
    }
    return shown !== this.markers.length;
  }

  private buildMarkers(): HitMarker[] {
    const { width, height } = this.size;
    const markers: HitMarker[] = [];
    for (const hit of this.duel.hits) {
      if (hit.answered || hit.landed) continue;
      const at = ringPlace(hit.angle, MARKER_BEYOND, width, height);
      markers.push({ id: hit.id, name: hit.name, big: hit.damage >= BIG_HIT, x: at.x, y: at.y, shownAt: hit.shownAt, landsAt: hit.landsAt });
    }
    return markers;
  }
}
