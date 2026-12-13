import { makeAutoObservable } from 'mobx';
import type { LimbId } from '../../model/battle/types';
import type { ButtonMode, SlotView } from '../../model/battle/duel';
import type { AnnounceKind, BadgeView, HitMarker, LimbLook } from '../../model/battle/view';
import type { RingHit } from './Ring';

export type { ButtonMode, SlotView } from '../../model/battle/duel';
export type { AnnounceKind, HitMarker } from '../../model/battle/view';

/** A technique in the player's loadout, as its slot shows it. */
export interface LoadoutSlot {
  limb: LimbId;
  name: string;
}

export type BattleResult = 'won' | 'lost' | 'fled' | null;

/** An enemy technique as the view shows it, beside its limb on the ring. */
export interface EnemyTechniqueView {
  name: string;
  limb: LimbId;
  icon: string;
  online: boolean;
  /** Stacks it has built (momentum), shown on its badge; 0 shows none. */
  stacks: number;
  /** Where it sits, as fractions of the stage. */
  x: number;
  y: number;
}

/** Stamina just paid (a tap, a blocked blow), shown fading on the gauge. */
export interface Payment {
  id: number;
  /** The gauge before and after, in bars. */
  from: number;
  to: number;
}

const STEPS = 60;
const step = (fraction: number): number => Math.round(Math.min(1, Math.max(0, fraction)) * STEPS) / STEPS;

const emptySlot = (): SlotView => ({ enabled: false, enableable: false, shatter: 0, committed: false, taps: 0, ready: false });

const sameSlot = (a: SlotView, b: SlotView): boolean =>
  a.enabled === b.enabled && a.enableable === b.enableable && a.shatter === b.shatter && a.committed === b.committed && a.taps === b.taps && a.ready === b.ready;

/**
 * The battle's state, and only state: the scene writes it every frame from
 * the duel (`model/battle/duel.ts`); `BattleView` (React) and `BattleStage`
 * (Phaser) read it, dumbly. Moments (a crit, a clash, a cast) aren't stored:
 * the scene hands them to `BattleStage` as the duel's events.
 *
 * What React shows is observable, rounded so it re-renders only on change.
 * What only the stage draws each frame (the indicator, the hits on the ring,
 * the guard, the limbs' look) is plain, read in the stage's update.
 *
 * One exception to "state only": `hurtCount` and `healCount` count moments,
 * so the HP bar can replay its shake or glow by keying on them (React has no
 * other way to restart a CSS animation).
 */
export class BattleStore {
  /**
   * Battle time in ms. It stops during hit-stops and while the game is
   * paused, so countdowns drawn from it match when hits land.
   */
  clock = 0;
  health = 0;
  maxHealth = 0;
  enemyHealth = 0;
  enemyMaxHealth = 0;
  enemyName = '';
  /** Stamina, the ATB gauge, in bars, in steps of 1/50 of a bar (so the gauge doesn't re-render every frame). */
  stamina = 0;
  /** Bars in the gauge. */
  staminaMax = 0;
  /** What a tap costs, in bars. */
  tapCost = 0;
  /** The last stamina paid, so the gauge can show what it took. */
  payment: Payment | null = null;
  button: ButtonMode = 'strike';
  /** How far a charge has built, 0 to 1. */
  charge = 0;
  /** The Skill timer, 0 to 1: full, a technique can be enabled. */
  skill = 0;
  /** The player's techniques, in loadout order (the keys 1–4); set once a fight. */
  loadout: LoadoutSlot[] = [];
  /** The technique slots, by limb. */
  slots: Partial<Record<LimbId, SlotView>> = {};
  enemyTechniques: EnemyTechniqueView[] = [];
  /** The enemy's attack being announced at the top of the stage until its hits appear, its technique while it's cast, or its stance while it's up. */
  enemyAction: string | null = null;
  enemyActionKind: AnnounceKind = 'attack';
  /** How many letters of `enemyAction` have typed out. */
  announceRevealed = 0;
  /** A countdown for each hit on the ring that's still coming. */
  markers: HitMarker[] = [];
  result: BattleResult = null;
  /** Blows that have hurt the player so far, so the HP bar can replay its shake on each. */
  hurtCount = 0;
  /** Shatters so far, so the HP bar can replay its glow. */
  healCount = 0;
  /** Fading out to leave. */
  leaving = false;

  // ---- drawn by the stage every frame: plain, not observed

  /** The indicator's angle on the ring. */
  indicator = 0;
  /** The hits on the ring. */
  ringHits: readonly RingHit[] = [];
  /** A guard is up. */
  guarding = false;
  /** How far a charge has built, unrounded, or null when not charging. */
  charging: number | null = null;
  /** How the enemy's limbs look: crit bands, wards, armor, a stance. */
  look: LimbLook | null = null;

  constructor() {
    makeAutoObservable(this, { indicator: false, ringHits: false, guarding: false, charging: false, look: false });
  }

  setClock(clock: number): void {
    this.clock = clock;
  }

  setHealth(health: number, max = this.maxHealth): void {
    this.health = Math.ceil(health);
    this.maxHealth = max;
  }

  setEnemy(name: string, health: number, max = this.enemyMaxHealth): void {
    this.enemyName = name;
    this.enemyHealth = health;
    this.enemyMaxHealth = max;
  }

  setStamina(stamina: number, max: number, tapCost: number, payment: Payment | null): void {
    this.stamina = Math.round(stamina * 50) / 50;
    this.staminaMax = max;
    this.tapCost = tapCost;
    if (payment?.id !== this.payment?.id) this.payment = payment;
  }

  setButton(button: ButtonMode, charge: number): void {
    this.button = button;
    this.charge = step(charge);
  }

  setSkill(skill: number): void {
    this.skill = step(skill);
  }

  /** Sets a slot, rounded; only when something shown changed. */
  setSlot(key: LimbId, view: SlotView): void {
    const rounded: SlotView = { ...view, shatter: step(view.shatter) };
    const current = this.slots[key];
    if (current && sameSlot(current, rounded)) return;
    this.slots[key] = rounded;
  }

  slot(key: LimbId): SlotView {
    return this.slots[key] ?? emptySlot();
  }

  setLoadout(loadout: LoadoutSlot[]): void {
    this.loadout = loadout;
  }

  /** The loadout's technique on a limb, if any. */
  technique(limb: LimbId): LoadoutSlot | undefined {
    return this.loadout.find((slot) => slot.limb === limb);
  }

  setEnemyTechniques(views: EnemyTechniqueView[]): void {
    this.enemyTechniques = views;
  }

  /** Updates whether one enemy technique is online, its stacks, and where its icon sits; only what changed. */
  setEnemyTechnique(i: number, next: BadgeView): void {
    const view = this.enemyTechniques[i];
    if (!view) return;
    if (view.online !== next.online) view.online = next.online;
    if (view.stacks !== next.stacks) view.stacks = next.stacks;
    if (view.x !== next.x) view.x = next.x;
    if (view.y !== next.y) view.y = next.y;
  }

  /** The announcement at the top, and how much of it has typed out; only what changed. */
  setAnnouncement(name: string | null, kind: AnnounceKind, revealed: number): void {
    if (this.enemyAction !== name) this.enemyAction = name;
    if (this.enemyActionKind !== kind) this.enemyActionKind = kind;
    if (this.announceRevealed !== revealed) this.announceRevealed = revealed;
  }

  /** The countdowns, replaced only when the hits they count down to (or where they sit) change. */
  setMarkers(markers: HitMarker[]): void {
    const same = markers.length === this.markers.length && markers.every((m, i) => m.id === this.markers[i].id && m.x === this.markers[i].x && m.y === this.markers[i].y);
    if (!same) this.markers = markers;
  }

  /** What the stage draws each frame. */
  setRing(indicator: number, hits: readonly RingHit[], guarding: boolean, charging: number | null, look: LimbLook): void {
    this.indicator = indicator;
    this.ringHits = hits;
    this.guarding = guarding;
    this.charging = charging;
    this.look = look;
  }

  setResult(result: BattleResult): void {
    this.result = result;
  }

  hurt(): void {
    this.hurtCount += 1;
  }

  healed(): void {
    this.healCount += 1;
  }

  setLeaving(leaving: boolean): void {
    this.leaving = leaving;
  }

  reset(): void {
    this.clock = 0;
    this.button = 'strike';
    this.charge = 0;
    this.slots = {};
    this.loadout = [];
    this.payment = null;
    this.enemyTechniques = [];
    this.enemyAction = null;
    this.enemyActionKind = 'attack';
    this.announceRevealed = 0;
    this.markers = [];
    this.result = null;
    this.leaving = false;
    this.hurtCount = 0;
    this.healCount = 0;
    this.indicator = 0;
    this.ringHits = [];
    this.guarding = false;
    this.charging = null;
    this.look = null;
  }
}
