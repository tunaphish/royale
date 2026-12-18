import { ANNOUNCE_MS } from '../../data/battle';
import { BIG_HIT } from '../../data/battleLook';
import type { Duel } from './duel';
import type { Match } from './match';
import type { Arc, Zone } from './ring';
import { SLOT_COUNT } from './types';

/**
 * How the duel looks, worked out from it: where things sit beside the ring,
 * which announcement shows and how much of it has typed out, the enemy's
 * open zones and what lies on the ring. Pure, so it's tested on its own; the scene copies it into the store
 * each frame (`BattleView` and `BattleStage` read it there).
 *
 * Phones stutter on garbage, so `BattleViewModel.update` allocates nothing on
 * a frame where nothing changed: it keeps its objects and changes their
 * fields, and rebuilds the countdowns only when the hits on the ring change.
 */

/** Where a hit's countdown box sits from the ring, in stage pixels: inside it. */
export const MARKER_BEYOND = -38;
/** The share of an announcement's time its name types out in, at most: long names type faster. */
export const ANNOUNCE_TYPING_SHARE = 0.6;

/** Ring angles (degrees, clockwise from the top) to screen radians (clockwise from the right). */
export const ringRadians = (angle: number): number => ((angle - 90) * Math.PI) / 180;

/** Where the ring sits on a stage of `width` × `height` pixels (the part in view, above the message box): centred on the upper middle, where the enemy's body is. */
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

/** What's on the ring besides the hits: the enemy's open zones, armor's bands, thorns, and whether a stance is up. */
export interface RingLook {
  /** The enemy's open hit zones, with their crit bands. */
  zones: readonly Zone[];
  /** Where armor lies on the ring. */
  armor: Arc[];
  /** Where thorns lie on the ring. */
  thorns: Arc[];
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
  /**
   * A pattern's countdown, in battle time: it drains from `countdownFrom`
   * (announced) to `countdownTo` (its first hit lands). Both 0: none.
   */
  countdownFrom: number;
  countdownTo: number;
}

/**
 * The announcement at the top: the attack announced, else a technique under
 * way (a stance, a rest: its module's `shown`), else a pattern whose hits are
 * still coming (counting down to its first landing, from when it was
 * announced), else a hidden draw, none once the round is over; its name typing out on the battle clock at `letterMs` a letter, or
 * faster, so it's out within `ANNOUNCE_TYPING_SHARE` of its time.
 */
export function announcementOf(duel: Duel, letterMs: number, into: Announcement): Announcement {
  const { enemy, clock } = duel;
  into.name = null;
  into.kind = 'attack';
  into.revealed = 0;
  into.countdownFrom = 0;
  into.countdownTo = 0;
  if (duel.result) return into;
  const { loadout } = enemy;
  let at = 0;
  const ms = ANNOUNCE_MS;
  if (enemy.announced) {
    const { attack } = enemy.announced;
    into.name = attack.name;
    at = enemy.announced.at;
    // a pattern counts down from its announcement (its hits made as in `Enemy.hitsOf`)
    if (attack.hits.length > 1) {
      into.countdownFrom = at;
      into.countdownTo = enemy.announced.hitsAt + Math.min(...attack.hits.map((hit) => hit.windupMs)) * enemy.haste;
    }
  }
  // a technique under way (a stance, a rest): shown for as long as it lasts
  for (let i = 0; i < loadout.length && !into.name; i++) {
    const shown = enemy.shown(i);
    if (!shown) continue;
    into.name = loadout[i].name;
    into.kind = 'stance';
    at = shown.at;
  }
  // a pattern: its name stays up while its hits are coming, the countdown on to its first landing
  const pattern = into.name ? null : patternHit(duel);
  if (pattern) {
    into.name = pattern.name;
    at = pattern.announcedAt;
    into.countdownFrom = pattern.announcedAt;
    into.countdownTo = pattern.startsAt;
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

/** The pattern whose hits are still coming, if any. */
const patternHit = (duel: Duel) => duel.hits.find((hit) => hit.pattern && !hit.answered && !hit.landed)?.pattern ?? null;

/** A hit still coming that's hidden (a draw before its last moments), if any. */
const hiddenHit = (duel: Duel) => duel.hits.find((hit) => !hit.pattern && !hit.answered && !hit.landed && duel.clock < hit.revealAt) ?? null;

/** Whether a hit is drawn: still coming, and showing. */
export const showing = (hit: { answered: boolean; landed: boolean; revealAt: number }, clock: number): boolean =>
  !hit.answered && !hit.landed && clock >= hit.revealAt;

/** Whether a hit has a countdown of its own: showing, and not one of a pattern's (the announcement counts those down). */
const counted = (hit: { answered: boolean; landed: boolean; revealAt: number; pattern: unknown }, clock: number): boolean =>
  !hit.pattern && showing(hit, clock);

/**
 * The duel as it looks, kept up to date by `update`. Its objects are made
 * once and changed in place; `markers` is replaced only when the hits it
 * counts down to (or the stage's size) change.
 */
export class BattleViewModel {
  readonly look: RingLook;
  readonly announcement: Announcement = { name: null, kind: 'attack', revealed: 0, countdownFrom: 0, countdownTo: 0 };
  markers: HitMarker[] = [];

  private size = { width: 0, height: 0 };
  /** Where each countdown's hit was when it was built: a turning cut moves, and its countdown with it. */
  private markerAngles: number[] = [];

  constructor(
    private readonly duel: Duel,
    /** How long a letter of an announcement takes, at most (the story's typing speed). */
    private readonly letterMs: number,
  ) {
    const { enemy } = duel;
    // armor's bands and thorns are placed when the round starts, and stay put
    const arcsOf = (kind: 'armor' | 'thorns') => enemy.techniques.flatMap((state, i) => (enemy.loadout[i].effect.kind === kind ? state.arcs : []));
    this.look = { zones: enemy.zones, armor: arcsOf('armor'), thorns: arcsOf('thorns'), stance: false, version: 0 };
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
    // what sits beside the ring needs the stage's size: none before its first layout
    if (width && height && (resized || this.hitsChanged())) this.markers = this.buildMarkers();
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
    const stance = duel.enemy.stanceUp !== null;
    if (look.stance !== stance) changed = true;
    look.stance = stance;
    if (changed) look.version += 1;
  }

  /** Whether the hits still coming differ from the countdowns shown. */
  private hitsChanged(): boolean {
    let shown = 0;
    for (const hit of this.duel.hits) {
      if (!counted(hit, this.duel.clock)) continue;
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
      if (!counted(hit, this.duel.clock)) continue;
      this.markerAngles.push(hit.angle);
      const at = ringPlace(hit.angle, MARKER_BEYOND, width, height);
      markers.push({ id: hit.id, name: hit.name, big: hit.damage >= BIG_HIT, x: at.x, y: at.y, shownAt: hit.shownAt, landsAt: hit.landsAt });
    }
    return markers;
  }
}

/** An active as the preparation lists it: every one the player owns, and the basics, to field. */
export interface PrepareChoice {
  id: string;
  name: string;
  /** What it does, in plain words. */
  description: string;
  /** Mana to field it. */
  cost: number;
  /** ATB its first use takes, in bars. */
  atb: number;
  /** The slot it's in (1 to `SLOT_COUNT`), if it's in the loadout. */
  slot: number | null;
  /** Can't be picked now: the mana doesn't cover it in the picked slot. */
  disabled: boolean;
}

/** A passive as the preparation lists it. */
export interface PreparePassive {
  id: string;
  name: string;
  icon: string;
  description: string;
  cost: number;
  /** In the loadout. */
  on: boolean;
  /** Can't be put on now: the mana doesn't cover it. */
  disabled: boolean;
}

/** An enemy technique as the preparation lists it: the enemy's techniques show only while preparing. */
export interface PrepareEnemyTechnique {
  name: string;
  icon: string;
  description: string;
}

/** A slot as the preparation shows it: what's in it, and whether the next pick goes there. */
export interface PrepareSlot {
  slot: number;
  /** What's in it, by name; null if it's empty. */
  name: string | null;
  placing: boolean;
}

/** Mana as the preparation shows it: what there is, what the loadout costs, and what's left to carry over. */
export interface PrepareMana {
  mana: number;
  cost: number;
  /** Carried into the next round (negative: the loadout costs too much). */
  left: number;
}

/** What the preparation before a round shows. */
export interface PrepareView {
  /** Before the first round. */
  opening: boolean;
  /** The player's mana. */
  mana: PrepareMana;
  /** The enemy's techniques (it fields them all): what each does. */
  enemy: PrepareEnemyTechnique[];
  /** The slots, in order. */
  slots: PrepareSlot[];
  /** The slot the next pick goes in, counted from 1. */
  placing: number;
  /** Every active the player owns, then the basics, to put in the picked slot. */
  choices: PrepareChoice[];
  /** Every passive the player owns, on or off. */
  passives: PreparePassive[];
  /** The icons of the passives on. */
  passivesOn: string[];
  canStart: boolean;
}

/** The preparation as it looks, worked out from the match. */
export function prepareViewOf(match: Match): PrepareView {
  const { content } = match;
  const choice = (id: string): PrepareChoice => {
    const def = match.technique(id)!;
    const slot = match.slotOf(id);
    return { id, name: def.name, description: def.description, cost: def.cost, atb: def.atb, slot: slot === undefined ? null : slot + 1, disabled: !match.canPlace(id) };
  };
  const passive = (id: string): PreparePassive => {
    const def = content.passives[id];
    return { id, name: def.name, icon: def.icon, description: def.description, cost: def.cost, on: match.hasPassive(id), disabled: !match.canPickPassive(id) };
  };
  const enemy = match.enemyLoadout.map((id) => {
    const def = content.enemyTechniques[id];
    return { name: def.name, icon: def.icon, description: def.description };
  });
  return {
    opening: match.opening,
    mana: { mana: match.mana, cost: match.cost, left: match.left },
    enemy,
    slots: Array.from({ length: SLOT_COUNT }, (_, slot) => {
      const id = match.activeIn(slot);
      return { slot, name: id ? match.technique(id)!.name : null, placing: match.placing === slot };
    }),
    placing: match.placing + 1,
    choices: [...Object.keys(content.techniques), ...Object.keys(content.basics)].map(choice),
    passives: Object.keys(content.passives).map(passive),
    passivesOn: match.loadout.passives.map((id) => content.passives[id].icon),
    canStart: match.canStart,
  };
}
