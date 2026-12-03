import { makeAutoObservable } from 'mobx';
import type { ActionId } from '../../data/battle';

/** A countdown box beside one incoming hit on the ring. */
export interface HitMarker {
  id: number;
  name: string;
  /** CSS color, matching its arc. */
  color: string;
  /** Where it sits, as fractions of the stage. */
  x: number;
  y: number;
  /** When it appeared and when its hit lands, in battle time (`BattleStore.clock`). */
  shownAt: number;
  landsAt: number;
}

export type PopupKind = 'hit' | 'crit' | 'miss' | 'avoid' | 'parry' | 'hurt' | 'block';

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

/** Bars just paid for an action, shown fading on the gauge. */
export interface Payment {
  id: number;
  /** The gauge before and after, in bars. */
  from: number;
  to: number;
}

/**
 * The battle's state that the view shows, kept only here: the scene owns the
 * rules and reads and changes this. State the view never shows stays in the scene.
 */
export class BattleStore {
  /**
   * Battle time in ms, set by the scene each frame. It stops during hit-stops
   * and while the game is paused, so countdowns drawn from it match when hits land.
   */
  clock = 0;
  playerHealth = 0;
  playerMaxHealth = 0;
  enemyHealth = 0;
  enemyMaxHealth = 0;
  enemyName = '';
  /** The ATB gauge, in bars; below zero is debt. Refills a little every frame; the view shows `atbShown`. */
  atb = 0;
  atbBars = 0;
  /** The last action paid for, so the gauge can show what it took. */
  payment: Payment | null = null;
  readied: ActionId | null = null;
  blocking = false;
  /** Guard broken: can't act for a moment. */
  stunned = false;
  /** The enemy's action being announced at the top of the stage, until its hits appear on the ring. */
  enemyAction: string | null = null;
  /** How many letters of `enemyAction` have typed out. */
  announceRevealed = 0;
  markers: HitMarker[] = [];
  popups: Popup[] = [];
  result: BattleResult = null;
  /** Counts blows that hurt the player, so the HP bar can replay its shake on each. */
  hurtCount = 0;
  /** The last blow that hurt landed in ATB debt, so the HP bar shakes harder. */
  hurtHard = false;
  /** Counts picks below zero ATB (and blocks with none), so the gauge and button can replay their shake. */
  shortCount = 0;
  /** Fading out to leave. */
  leaving = false;

  constructor() {
    makeAutoObservable(this);
  }

  /** The gauge in steps of 1/50 of a bar. A computed, so what reads it re-renders only when that changes. */
  get atbShown(): number {
    return Math.round(this.atb * 50) / 50;
  }

  /** Below zero: nothing can be picked, and blows hurt more. */
  get inDebt(): boolean {
    return this.atb < 0;
  }

  /** Whole bars, for what only needs those (which costs are covered). */
  get atbWhole(): number {
    return Math.floor(this.atb);
  }

  setClock(clock: number): void {
    this.clock = clock;
  }

  setPlayerHealth(health: number, max = this.playerMaxHealth): void {
    this.playerHealth = health;
    this.playerMaxHealth = max;
  }

  setEnemy(name: string, health: number, max = this.enemyMaxHealth): void {
    this.enemyName = name;
    this.enemyHealth = health;
    this.enemyMaxHealth = max;
  }

  setAtb(atb: number, bars = this.atbBars): void {
    this.atb = atb;
    this.atbBars = bars;
  }

  setPayment(payment: Payment | null): void {
    this.payment = payment;
  }

  setReadied(action: ActionId | null): void {
    this.readied = action;
  }

  setBlocking(blocking: boolean): void {
    this.blocking = blocking;
  }

  setStunned(stunned: boolean): void {
    this.stunned = stunned;
  }

  setEnemyAction(name: string | null): void {
    this.enemyAction = name;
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

  hurt(hard = false): void {
    this.hurtCount += 1;
    this.hurtHard = hard;
  }

  short(): void {
    this.shortCount += 1;
  }

  setLeaving(leaving: boolean): void {
    this.leaving = leaving;
  }

  reset(): void {
    this.clock = 0;
    this.readied = null;
    this.blocking = false;
    this.stunned = false;
    this.enemyAction = null;
    this.announceRevealed = 0;
    this.payment = null;
    this.markers = [];
    this.popups = [];
    this.result = null;
    this.leaving = false;
    this.hurtCount = 0;
    this.hurtHard = false;
    this.shortCount = 0;
  }
}
