import { makeAutoObservable } from 'mobx';
import type { LimbId } from '../../model/battle/types';

/** A countdown box beside one incoming hit on the ring. */
export interface HitMarker {
  id: number;
  name: string;
  /** CSS color, matching its arc. */
  color: string;
  heavy: boolean;
  /** Where it sits, as fractions of the stage. */
  x: number;
  y: number;
  /** When it appeared and when its hit lands, in battle time (`BattleStore.clock`). */
  shownAt: number;
  landsAt: number;
}

export type PopupKind = 'hit' | 'crit' | 'miss' | 'avoid' | 'parry' | 'hurt' | 'block' | 'clash' | 'technique' | 'broken' | 'heal';

/** Short text over the stage: "crit 20", "evaded", "-12". */
export interface Popup {
  id: number;
  text: string;
  kind: PopupKind;
  /** Where it appears, as fractions of the stage; low in the middle if left out. */
  x?: number;
  y?: number;
}

export type BattleResult = 'won' | 'lost' | 'fled' | null;

/** A technique slot as the view shows it. Fractions are 0 to 1, in steps so they don't re-render every frame. */
export interface SlotView {
  /** Enabled: it can be committed. */
  enabled: boolean;
  /** Not enabled, and the unlock timer allows enabling it now. */
  enableable: boolean;
  /** How far a hold has gone toward shattering it. */
  shatter: number;
  /** Its active has taken over the action button. */
  committed: boolean;
  /** Free taps left on it while it's committed (Triple Strike); 0 for one without them. */
  taps: number;
  /** Its active could be committed now. */
  ready: boolean;
}

/** An enemy technique as the view shows it, beside its limb on the ring. */
export interface EnemyTechniqueView {
  name: string;
  limb: LimbId;
  icon: string;
  online: boolean;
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

/** What's announced at the top of the stage: an attack, or a technique being cast. */
export type AnnounceKind = 'attack' | 'technique';

/** What the action button does now. */
export type ButtonMode = 'strike' | 'block' | 'charge' | 'technique';

const STEPS = 60;
const step = (fraction: number): number => Math.round(Math.min(1, Math.max(0, fraction)) * STEPS) / STEPS;

const emptySlot = (): SlotView => ({ enabled: false, enableable: false, shatter: 0, committed: false, taps: 0, ready: false });

const sameSlot = (a: SlotView, b: SlotView): boolean =>
  a.enabled === b.enabled && a.enableable === b.enableable && a.shatter === b.shatter && a.committed === b.committed && a.taps === b.taps && a.ready === b.ready;

/**
 * The battle's state that the view shows. The duel (`model/battle/duel.ts`)
 * owns the rules; the scene copies what's shown here each frame, rounded, so
 * views only re-render when what they show changes.
 */
export class BattleStore {
  /**
   * Battle time in ms, set by the scene each frame. It stops during hit-stops
   * and while the game is paused, so countdowns drawn from it match when hits land.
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
  /** The committed active's name, while it has the button. */
  technique: string | null = null;
  /** How far a charge has built, 0 to 1. */
  charge = 0;
  /** The unlock timer, 0 to 1: full, a technique can be enabled. */
  unlock = 0;
  /** The technique slots, by limb. */
  slots: Partial<Record<LimbId, SlotView>> = {};
  enemyTechniques: EnemyTechniqueView[] = [];
  /** The enemy's attack being announced at the top of the stage until its hits appear, or its technique while it's cast. */
  enemyAction: string | null = null;
  enemyActionKind: AnnounceKind = 'attack';
  /** How many letters of `enemyAction` have typed out. */
  announceRevealed = 0;
  markers: HitMarker[] = [];
  popups: Popup[] = [];
  result: BattleResult = null;
  /** Counts blows that hurt the player, so the HP bar can replay its shake on each. */
  hurtCount = 0;
  /** Counts shatters, so the HP bar can replay its glow. */
  healCount = 0;
  /** Fading out to leave. */
  leaving = false;

  constructor() {
    makeAutoObservable(this);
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

  setButton(button: ButtonMode, technique: string | null, charge: number): void {
    this.button = button;
    this.technique = technique;
    this.charge = step(charge);
  }

  setUnlock(unlock: number): void {
    this.unlock = step(unlock);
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

  setEnemyTechniques(views: EnemyTechniqueView[]): void {
    this.enemyTechniques = views;
  }

  /** Updates whether one enemy technique is online, and where its icon sits; only what changed. */
  setEnemyTechnique(i: number, next: Pick<EnemyTechniqueView, 'online' | 'x' | 'y'>): void {
    const view = this.enemyTechniques[i];
    if (!view) return;
    if (view.online !== next.online) view.online = next.online;
    if (view.x !== next.x) view.x = next.x;
    if (view.y !== next.y) view.y = next.y;
  }

  setEnemyAction(name: string | null, kind: AnnounceKind = 'attack'): void {
    this.enemyAction = name;
    this.enemyActionKind = kind;
    this.announceRevealed = 0;
  }

  setAnnounceRevealed(revealed: number): void {
    this.announceRevealed = revealed;
  }

  addMarker(marker: HitMarker): void {
    this.markers.push(marker);
  }

  removeMarker(id: number): void {
    this.markers = this.markers.filter((marker) => marker.id !== id);
  }

  clearMarkers(): void {
    this.markers = [];
  }

  addPopup(popup: Popup): void {
    this.popups.push(popup);
  }

  removePopup(id: number): void {
    this.popups = this.popups.filter((popup) => popup.id !== id);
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
    this.technique = null;
    this.charge = 0;
    this.slots = {};
    this.payment = null;
    this.enemyTechniques = [];
    this.enemyAction = null;
    this.enemyActionKind = 'attack';
    this.announceRevealed = 0;
    this.markers = [];
    this.popups = [];
    this.result = null;
    this.leaving = false;
    this.hurtCount = 0;
    this.healCount = 0;
  }
}
