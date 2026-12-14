import { BIG_HIT } from '../../data/battleLook';
import type { Duel } from './duel';
import type { Match } from './match';
import { critArc, type Arc } from './ring';
import { isActiveEffect, LIMB_ORDER, type LimbId } from './types';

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
/** How much further out each further badge on the same limb sits, in stage pixels. */
export const BADGE_STEP = 26;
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
  /** Where online thorns are on the ring. */
  thorns: Arc[];
  /** Goes up whenever any of the above changes, so the ring redraws only then. */
  version: number;
}

/**
 * What's announced at the top of the stage: an attack (a draw's stays up
 * while it's hidden), or a stance, rest or rush (shown while it lasts).
 */
export type AnnounceKind = 'attack' | 'stance';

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
 * The announcement at the top: the attack announced, else the stance or rest
 * (shown while it's up), else a hidden draw or a rush, none once the round is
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
  const { loadout } = enemy;
  let at = 0;
  const ms = def.announceMs;
  if (enemy.announced) {
    into.name = enemy.announced.attack.name;
    at = enemy.announced.at;
  } else if (enemy.stance) {
    into.name = loadout[enemy.stance.index].name;
    into.kind = 'stance';
    at = enemy.stance.at;
  } else if (enemy.rest) {
    // a rest: shown for as long as it lasts
    into.name = loadout[enemy.rest.index].name;
    into.kind = 'stance';
    at = enemy.rest.at;
  } else {
    // a draw: its name stays up, typed out, while its hit is hidden
    const drawn = hiddenHit(duel);
    if (drawn) {
      into.name = drawn.name;
      at = drawn.shownAt - def.announceMs;
    } else if (enemy.rush) {
      // a rush: shown between its attacks, for as long as it lasts
      into.name = loadout[enemy.rush.index].name;
      into.kind = 'stance';
      at = enemy.rush.at;
    }
  }
  if (!into.name) return into;
  const perLetter = Math.min(letterMs, (ms * ANNOUNCE_TYPING_SHARE) / into.name.length);
  into.revealed = Math.min(into.name.length, Math.max(0, Math.floor((clock - at) / perLetter)));
  return into;
}

/** A hit still coming that's hidden (a draw before its last moments), if any. */
const hiddenHit = (duel: Duel) => duel.hits.find((hit) => !hit.answered && !hit.landed && duel.clock < hit.revealAt) ?? null;

/** Whether a hit is drawn and counted down: still coming, and showing. */
export const showing = (hit: { answered: boolean; landed: boolean; revealAt: number }, clock: number): boolean =>
  !hit.answered && !hit.landed && clock >= hit.revealAt;

/**
 * The duel as it looks, kept up to date by `update`. Its objects are made
 * once and changed in place; `markers` is replaced only when the hits it
 * counts down to (or the stage's size) change.
 */
export class BattleViewModel {
  readonly look: LimbLook;
  /** The online thorns, as bits by technique, as the look last gathered them. */
  private thornsOnline = 0;
  readonly announcement: Announcement = { name: null, kind: 'attack', revealed: 0 };
  /** One per enemy technique this round, in its order. */
  readonly badges: BadgeView[];
  markers: HitMarker[] = [];

  private size = { width: 0, height: 0 };
  /** Where each countdown's hit was when it was built: a turning cut moves, and its countdown with it. */
  private markerAngles: number[] = [];

  constructor(
    private readonly duel: Duel,
    /** How long a letter of an announcement takes, at most (the story's typing speed). */
    private readonly letterMs: number,
  ) {
    const { limbs } = duel;
    this.look = {
      // crit bands never change within a round: worked out once
      crit: byLimb((limb) => critArc(limbs[limb])),
      warded: byLimb(() => false),
      armored: byLimb(() => false),
      stance: false,
      thorns: [],
      version: 0,
    };
    this.badges = duel.enemy.loadout.map(() => ({ online: false, stacks: 0, x: 0, y: 0 }));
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
    // which thorns are online, as bits: their arcs are gathered again only when that changes
    const { enemy } = duel;
    let thorns = 0;
    enemy.loadout.forEach((def, i) => {
      if (def.effect.kind === 'thorns' && enemy.techniques[i].online) thorns |= 1 << i;
    });
    if (thorns !== this.thornsOnline) {
      this.thornsOnline = thorns;
      look.thorns = enemy.techniques.flatMap((state, i) => (thorns & (1 << i) ? state.arcs : []));
      changed = true;
    }
    if (changed) look.version += 1;
  }

  private updateBadges(resized: boolean): void {
    const { loadout } = this.duel.enemy;
    const { width, height } = this.size;
    loadout.forEach((def, i) => {
      const badge = this.badges[i];
      badge.online = this.duel.enemy.techniques[i].online;
      badge.stacks = def.effect.kind === 'momentum' ? this.duel.enemy.momentum : 0;
      if (resized && width && height) {
        // several on one limb line up outward from the ring
        const nth = loadout.slice(0, i).filter((other) => other.limb === def.limb).length;
        const at = ringPlace(this.duel.rules.limbs[def.limb].angle, BADGE_BEYOND + nth * BADGE_STEP, width, height);
        badge.x = round(at.x);
        badge.y = round(at.y);
      }
    });
  }

  /** Whether the hits still coming differ from the countdowns shown. */
  private hitsChanged(): boolean {
    let shown = 0;
    for (const hit of this.duel.hits) {
      if (!showing(hit, this.duel.clock)) continue;
      if (this.markers[shown]?.id !== hit.id || this.markerAngles[shown] !== hit.angle) return true;
      shown += 1;
    }
    return shown !== this.markers.length;
  }

  private buildMarkers(): HitMarker[] {
    const { width, height } = this.size;
    const markers: HitMarker[] = [];
    this.markerAngles = [];
    for (const hit of this.duel.hits) {
      if (!showing(hit, this.duel.clock)) continue;
      this.markerAngles.push(hit.angle);
      const at = ringPlace(hit.angle, MARKER_BEYOND, width, height);
      markers.push({ id: hit.id, name: hit.name, big: hit.damage >= BIG_HIT, x: at.x, y: at.y, shownAt: hit.shownAt, landsAt: hit.landsAt });
    }
    return markers;
  }
}

/** An active as the preparation lists it: to pick for the opening, or offered between rounds. */
export interface PrepareChoice {
  id: string;
  name: string;
  cooldownMs: number;
  /** The quadrant it's on, by name, if it's in the loadout. */
  on: string | null;
}

/** A quadrant as the preparation shows it: what's on it, and whether the next pick goes there. */
export interface PrepareQuadrant {
  limb: LimbId;
  /** The active on it, by name. */
  name: string | null;
  placing: boolean;
}

/** What the preparation before a round shows. */
export interface PrepareView {
  /** Before the first round: an active on each quadrant, picked from everything. */
  opening: boolean;
  round: number;
  rounds: number;
  /** What the enemy just picked (between rounds), and what it replaced. */
  enemyPick: { name: string; icon: string; active: boolean; limb: string; replaced: string | null } | null;
  /** The quadrants, in quadrant order. */
  quadrants: PrepareQuadrant[];
  /** The quadrant the next pick goes on, by name. */
  placing: string;
  /** The opening: every active. Between rounds: the offers. */
  choices: PrepareChoice[];
  /** An offer has been taken: no more this time. */
  taken: boolean;
  /** Quadrants that can be shattered, with what's on them. */
  shatter: { limb: LimbId; limbName: string; names: string[] }[];
  canStart: boolean;
}

/** The preparation as it looks, worked out from the match. */
export function prepareViewOf(match: Match): PrepareView {
  const { content } = match;
  const limbName = (limb: LimbId | undefined): string | null => (limb ? content.limbs[limb].name : null);
  const choice = (id: string): PrepareChoice => ({
    id,
    name: content.techniques[id].name,
    cooldownMs: content.techniques[id].cooldownMs,
    on: limbName(match.limbOf(id)),
  });
  const picked = match.enemyPick;
  const pickDef = picked ? content.enemyTechniques[picked.id] : null;
  const activeName = (limb: LimbId): string | null => {
    const id = match.activeOn(limb);
    return id === undefined ? null : content.techniques[id].name;
  };
  return {
    opening: match.opening,
    round: match.round,
    rounds: match.enemy.rounds,
    enemyPick: picked && pickDef
      ? {
          name: pickDef.name,
          icon: pickDef.icon,
          active: isActiveEffect(pickDef.effect),
          limb: content.limbs[pickDef.limb].name,
          replaced: picked.replaced ? content.enemyTechniques[picked.replaced].name : null,
        }
      : null,
    quadrants: LIMB_ORDER.map((limb) => ({ limb, name: activeName(limb), placing: match.placing === limb })),
    placing: content.limbs[match.placing].name,
    choices: (match.opening ? Object.keys(content.techniques) : match.offers).map(choice),
    taken: !!match.taken,
    shatter: LIMB_ORDER.filter((limb) => match.canShatter(limb)).map((limb) => ({
      limb,
      limbName: content.limbs[limb].name,
      names: [activeName(limb), ...match.passivesOn(limb).map((id) => content.passives[id].name)].filter((n): n is string => n !== null),
    })),
    canStart: match.canStart,
  };
}
