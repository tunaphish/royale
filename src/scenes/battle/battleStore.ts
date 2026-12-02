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

export type BattleResult = 'won' | 'lost' | null;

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
  /** Refills a little every frame; the view shows `staminaPoints`. */
  stamina = 0;
  staminaMax = 0;
  readied: ActionId | null = null;
  blocking = false;
  /** Guard broken: can't act for a moment. */
  stunned = false;
  /** The enemy's action being announced at the top of the stage, until its hits appear on the ring. */
  enemyAction: string | null = null;
  markers: HitMarker[] = [];
  popups: Popup[] = [];
  result: BattleResult = null;
  /** Counts blows that hurt the player, so the HP bar can replay its shake on each. */
  hurtCount = 0;
  /** Counts presses without enough stamina, so the stamina bar and button can replay their shake. */
  shortCount = 0;
  /** Fading out to leave. */
  leaving = false;

  constructor() {
    makeAutoObservable(this);
  }

  /** Whole stamina points. A computed, so what reads it re-renders only when the whole number changes. */
  get staminaPoints(): number {
    return Math.floor(this.stamina);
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

  setStamina(stamina: number, max = this.staminaMax): void {
    this.stamina = stamina;
    this.staminaMax = max;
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
    this.markers = [];
    this.popups = [];
    this.result = null;
    this.leaving = false;
    this.hurtCount = 0;
    this.shortCount = 0;
  }
}
