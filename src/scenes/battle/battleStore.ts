import { makeAutoObservable } from 'mobx';
import type { ButtonMode, SlotView } from '../../model/battle/duel';
import type { MatchPhase } from '../../model/battle/match';
import type { AnnounceKind, HitMarker, PrepareView, RingLook } from '../../model/battle/view';
import type { RingHit } from './Ring';

export type { ButtonMode, SlotView } from '../../model/battle/duel';
export type { AnnounceKind, HitMarker, PrepareView } from '../../model/battle/view';

/** A slot of the player's loadout, as the controls show it: its active, if any. */
export interface LoadoutSlot {
  slot: number;
  name: string | null;
}

/** The ATB bar, as the action button's background shows it. */
export interface AtbView {
  /** Bars in it, rounded (below 0 while overspent). */
  value: number;
  bars: number;
  locked: boolean;
}

export type BattleResult = 'won' | 'lost' | 'fled' | null;

const STEPS = 60;
const step = (fraction: number): number => Math.round(Math.min(1, Math.max(0, fraction)) * STEPS) / STEPS;
/** ATB shown to a fiftieth of a bar: smooth to the eye, few re-renders. */
const stepAtb = (value: number): number => Math.round(value * 50) / 50;

const emptySlot = (): SlotView => ({ ready: false, committed: false, taps: 0, cost: 0, short: false });

const sameSlot = (a: SlotView, b: SlotView): boolean => a.ready === b.ready && a.committed === b.committed && a.taps === b.taps && a.cost === b.cost && a.short === b.short;

/**
 * The battle's state, and only state: the scene writes it every frame from
 * the match and its duel (`model/battle/match.ts`, `duel.ts`); `BattleView`
 * (React) and `BattleStage` (Phaser) read it, dumbly. Moments (a crit, a parry) aren't stored:
 * the scene hands them to `BattleStage` as the duel's events.
 *
 * What React shows is observable, rounded so it re-renders only on change.
 * What only the stage draws each frame (the indicator, the hits on the ring,
 * the guard, the ring's look) is plain, read in the stage's update.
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
  /** Preparing before a round, fighting one, or over. */
  phase: MatchPhase = 'prepare';
  /** The round under way (or next), and how many there are. */
  round = 1;
  rounds = 1;
  /** What the preparation shows, while preparing. */
  prepare: PrepareView | null = null;
  /** Preparing: the slot whose picker is open over the stage, if any. */
  picking: number | null = null;
  /** Preparing: the enemy technique opened from its badge (an index into `prepare.enemy`), if any. */
  inspecting: number | null = null;
  button: ButtonMode = 'idle';
  /** How far a charge has built, 0 to 1. */
  charge = 0;
  /** The ATB bar. */
  atb: AtbView = { value: 0, bars: 3, locked: false };
  /** The player's slots, in order (the keys 1–4); set each round. */
  loadout: LoadoutSlot[] = [];
  /** The technique slots, by slot. */
  slots: Partial<Record<number, SlotView>> = {};
  /** The enemy's attack being announced at the top of the stage until its hits appear, or its stance (or rest) while it's up. */
  enemyAction: string | null = null;
  enemyActionKind: AnnounceKind = 'attack';
  /** How the enemy's attack announcements look (`EnemyDef.announceStyle`); set once a fight. */
  announceStyle: 'plain' | 'ink' = 'plain';
  /** How many letters of `enemyAction` have typed out. */
  announceRevealed = 0;
  /** A pattern's countdown in the announcement, in battle time: from when it was announced to its first hit landing (both 0: none). */
  announceFrom = 0;
  announceTo = 0;
  /** A countdown for each hit on the ring that's still coming. */
  markers: HitMarker[] = [];
  result: BattleResult = null;
  /** The menu (settings, the way out) is open in the box, from the HUD's button. */
  menu = false;
  /** Between rounds, before preparing: the enemy's talk in the box, then the technique it picked shown. */
  interlude = false;
  /** Blows that have hurt the player so far, so the HP bar can replay its shake on each. */
  hurtCount = 0;
  /** Heals so far (shatters, a second wind), so the HP bar can replay its glow. */
  healCount = 0;

  // ---- drawn by the stage every frame: plain, not observed

  /** The indicator's angle on the ring. */
  indicator = 0;
  /** The hits on the ring. */
  ringHits: readonly RingHit[] = [];
  /** A guard is up. */
  guarding = false;
  /** How far a charge has built, unrounded, or null when not charging. */
  charging: number | null = null;
  /** How the ring looks: the enemy's open zones, armor, thorns, a stance. */
  look: RingLook | null = null;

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
    // whole points, like the player's: a rest heals in fractions
    this.enemyHealth = Math.ceil(health);
    this.enemyMaxHealth = max;
  }

  /** The menu can open while preparing or once it's over, never during a round or the enemy's talk. */
  get canMenu(): boolean {
    return this.phase !== 'round' && !this.interlude && (this.prepare !== null || this.result !== null);
  }

  setMenu(open: boolean): void {
    this.menu = open && this.canMenu;
  }

  setPhase(phase: MatchPhase, round: number, rounds: number): void {
    this.phase = phase;
    this.round = round;
    this.rounds = rounds;
  }

  /** Opens the picker on a slot (closing what's open), or closes it. */
  setPicking(picking: number | null): void {
    this.picking = picking;
    if (picking !== null) this.inspecting = null;
  }

  /** Opens an enemy technique from its badge (closing the picker), or closes it. */
  setInspecting(index: number | null): void {
    this.inspecting = index;
    if (index !== null) this.picking = null;
  }

  setPrepare(prepare: PrepareView | null): void {
    this.prepare = prepare;
    if (!prepare) {
      this.picking = null;
      this.inspecting = null;
    }
  }

  setButton(button: ButtonMode, charge: number): void {
    this.button = button;
    this.charge = step(charge);
  }

  /** The ATB bar, rounded; only when something shown changed. */
  setAtb(value: number, bars: number, locked: boolean): void {
    const rounded = stepAtb(value);
    if (this.atb.value !== rounded || this.atb.bars !== bars || this.atb.locked !== locked) this.atb = { value: rounded, bars, locked };
  }

  /** Sets a slot; only when something shown changed. */
  setSlot(key: number, view: SlotView): void {
    const current = this.slots[key];
    if (current && sameSlot(current, view)) return;
    this.slots[key] = { ...view };
  }

  slot(key: number): SlotView {
    return this.slots[key] ?? emptySlot();
  }

  setLoadout(loadout: LoadoutSlot[]): void {
    this.loadout = loadout;
  }

  /** The announcement at the top, and how much of it has typed out; only what changed. */
  setAnnounceStyle(style: 'plain' | 'ink'): void {
    this.announceStyle = style;
  }

  setAnnouncement(name: string | null, kind: AnnounceKind, revealed: number, countdownFrom = 0, countdownTo = 0): void {
    if (this.enemyAction !== name) this.enemyAction = name;
    if (this.enemyActionKind !== kind) this.enemyActionKind = kind;
    if (this.announceRevealed !== revealed) this.announceRevealed = revealed;
    if (this.announceFrom !== countdownFrom) this.announceFrom = countdownFrom;
    if (this.announceTo !== countdownTo) this.announceTo = countdownTo;
  }

  /** The countdowns, replaced only when the hits they count down to (or where they sit) change. */
  setMarkers(markers: HitMarker[]): void {
    const same = markers.length === this.markers.length && markers.every((m, i) => m.id === this.markers[i].id && m.x === this.markers[i].x && m.y === this.markers[i].y);
    if (!same) this.markers = markers;
  }

  /** What the stage draws each frame. */
  setRing(indicator: number, hits: readonly RingHit[], guarding: boolean, charging: number | null, look: RingLook): void {
    this.indicator = indicator;
    this.ringHits = hits;
    this.guarding = guarding;
    this.charging = charging;
    this.look = look;
  }

  setInterlude(interlude: boolean): void {
    this.interlude = interlude;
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

  /** A round is over: nothing of it stays on the ring or the slots, and the enemy's HP is full again for the next. */
  clearRound(): void {
    this.button = 'idle';
    this.charge = 0;
    this.slots = {};
    this.atb = { value: 0, bars: this.atb.bars, locked: false };
    this.enemyAction = null;
    this.announceRevealed = 0;
    this.announceFrom = 0;
    this.announceTo = 0;
    this.markers = [];
    this.enemyHealth = this.enemyMaxHealth;
    this.ringHits = [];
    this.guarding = false;
    this.charging = null;
    // zones, armor and thorns are the round's: none show until the next starts
    this.look = null;
  }

  reset(): void {
    this.menu = false;
    this.clock = 0;
    this.phase = 'prepare';
    this.round = 1;
    this.rounds = 1;
    this.prepare = null;
    this.picking = null;
    this.inspecting = null;
    this.button = 'idle';
    this.charge = 0;
    this.atb = { value: 0, bars: 3, locked: false };
    this.slots = {};
    this.loadout = [];
    this.enemyAction = null;
    this.enemyActionKind = 'attack';
    this.announceStyle = 'plain';
    this.announceRevealed = 0;
    this.announceFrom = 0;
    this.announceTo = 0;
    this.markers = [];
    this.result = null;
    this.interlude = false;
    this.hurtCount = 0;
    this.healCount = 0;
    this.indicator = 0;
    this.ringHits = [];
    this.guarding = false;
    this.charging = null;
    this.look = null;
  }
}
