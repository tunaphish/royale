import { makeAutoObservable } from 'mobx';
import type { SlotView, StanceView } from '../../model/battle/duel';
import type { MatchPhase } from '../../model/battle/match';
import { SLOT_COUNT, STANCE_COUNT } from '../../model/battle/types';
import type { AnnounceKind, RingLook } from '../../model/battle/view';
import type { RingHit } from './Ring';

export type { SlotView, StanceView } from '../../model/battle/duel';
export type { AnnounceKind } from '../../model/battle/view';

export type BattleResult = 'won' | 'lost' | 'fled' | null;

const STEPS = 60;
const step = (fraction: number): number => Math.round(Math.min(1, Math.max(0, fraction)) * STEPS) / STEPS;
/** ATB shown to a fiftieth of a bar: smooth to the eye, few re-renders. */
const stepAtb = (value: number): number => Math.round(value * 50) / 50;

const emptySlot = (): SlotView => ({ kind: null, ready: false, channelling: 0, cast: false, readied: false, holding: false, up: false, cost: 0, short: false, curse: null, primed: false, chainOf: 0, chain: 0 });
const emptyStance = (): StanceView => ({ value: 0, bars: 6, exhausted: false, streak: 0, channelling: false, leaden: false });

const sameSlot = (a: SlotView, b: SlotView): boolean =>
  a.kind === b.kind && a.ready === b.ready && a.channelling === b.channelling && a.cast === b.cast && a.readied === b.readied && a.holding === b.holding && a.up === b.up && a.cost === b.cost && a.short === b.short && a.curse === b.curse && a.primed === b.primed && a.chainOf === b.chainOf && a.chain === b.chain;

const sameStance = (a: StanceView, b: StanceView): boolean => a.value === b.value && a.bars === b.bars && a.exhausted === b.exhausted && a.streak === b.streak && a.channelling === b.channelling && a.leaden === b.leaden;

/**
 * The battle's state, and only state: the scene writes it every frame from
 * the match and its duel (`model/battle/match.ts`, `duel.ts`); `BattleView`
 * (React) and `BattleStage` (Phaser) read it, dumbly. Moments (a crit, a
 * fizzle) aren't stored: the scene hands them to `BattleStage` as the duel's events.
 *
 * What React shows is observable, rounded so it re-renders only on change.
 * What only the stage draws each frame (the indicator, the hits on the ring,
 * the block, the ring's look) is plain, read in the stage's update.
 *
 * One exception to "state only": `hurtCount` counts moments, so the HP bar
 * can replay its shake by keying on it (React has no other way to restart a
 * CSS animation).
 */
export class BattleStore {
  /**
   * Battle time in ms. It stops during hit-stops and while the game is
   * paused, so countdowns drawn from it match when hits land.
   */
  clock = 0;
  health = 0;
  maxHealth = 0;
  /** Damage Grit holds back, not yet off `health`. */
  held = 0;
  enemyHealth = 0;
  enemyMaxHealth = 0;
  enemyName = '';
  /** Between HP bars, fighting one, or over. */
  phase: MatchPhase = 'between';
  /** The HP bar under way (or next), and how many there are. */
  round = 1;
  rounds = 1;
  /** The stance whose slots are in the player's hands. */
  active = 0;
  /** Each stance's bar. */
  stances: StanceView[] = Array.from({ length: STANCE_COUNT }, emptyStance);
  /** What's in every slot, by stance, by name (null: empty); set once a fight. */
  names: (string | null)[][] = [];
  /** The injury in every slot, by stance, by name (null: none). */
  injuries: (string | null)[][] = [];
  /** Each stance's name, if it's a named one. */
  stanceNames: (string | null)[] = [];
  /** The active stance's slots, as they look now. */
  slots: SlotView[] = Array.from({ length: SLOT_COUNT }, emptySlot);
  /** The enemy is staggered. */
  staggered = false;
  /** The enemy's attack being announced at the top of the stage until its hits appear, or its stance (or rest) while it's up. */
  enemyAction: string | null = null;
  enemyActionKind: AnnounceKind = 'attack';
  /** How the enemy's attack announcements look (`EnemyDef.announceStyle`); set once a fight. */
  announceStyle: 'plain' | 'ink' = 'plain';
  /** How many letters of `enemyAction` have typed out. */
  announceRevealed = 0;
  result: BattleResult = null;
  /** The menu (settings, the way out) is open in the box, from the HUD's button. */
  menu = false;
  /** Between HP bars: the enemy's talk in the box, then the technique it picked shown. */
  interlude = false;
  /** The fight is opening: no controls yet. */
  opening = false;
  /** A scene is playing itself before the fight opens (`CUTSCENES`). */
  cutscene = false;
  /** Dev builds: that scene is paused (`Battle.togglePause`), and where: its song's time and what's on the stage. */
  paused: string | null = null;
  /** Blows that have hurt the player so far, so the HP bar can replay its shake on each. */
  hurtCount = 0;

  // ---- drawn by the stage every frame: plain, not observed

  /** The indicator's angle on the ring. */
  indicator = 0;
  /** The hits on the ring. */
  ringHits: readonly RingHit[] = [];
  /** Block is up. */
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

  setHeld(held: number): void {
    this.held = Math.ceil(held);
  }

  setEnemy(name: string, health: number, max = this.enemyMaxHealth): void {
    this.enemyName = name;
    // whole points, like the player's: a rest heals in fractions
    this.enemyHealth = Math.ceil(health);
    this.enemyMaxHealth = max;
  }

  /** The menu can open once the fight is over, never during it or the enemy's talk. */
  get canMenu(): boolean {
    return this.phase === 'over' && this.result !== null;
  }

  setMenu(open: boolean): void {
    this.menu = open && this.canMenu;
  }

  setPhase(phase: MatchPhase, round: number, rounds: number): void {
    this.phase = phase;
    this.round = round;
    this.rounds = rounds;
  }

  setNames(names: (string | null)[][], stanceNames: (string | null)[], injuries: (string | null)[][]): void {
    this.names = names;
    this.injuries = injuries;
    this.stanceNames = stanceNames;
  }

  setActive(active: number): void {
    this.active = active;
  }

  /** A stance's bar, rounded; only when something shown changed. */
  setStance(index: number, view: StanceView): void {
    const rounded = { ...view, value: stepAtb(view.value) };
    if (sameStance(this.stances[index], rounded)) return;
    this.stances[index] = rounded;
  }

  /** A slot of the active stance; only when something shown changed. */
  setSlot(index: number, view: SlotView): void {
    // a cast's channelling shown in steps, so the slot re-renders only as its fill moves
    const stepped = view.channelling > 0 ? { ...view, channelling: step(view.channelling) } : view;
    if (sameSlot(this.slots[index], stepped)) return;
    this.slots[index] = { ...stepped };
  }

  setStaggered(staggered: boolean): void {
    this.staggered = staggered;
  }

  setAnnounceStyle(style: 'plain' | 'ink'): void {
    this.announceStyle = style;
  }

  /** The announcement at the top, and how much of it has typed out; only what changed. */
  setAnnouncement(name: string | null, kind: AnnounceKind, revealed: number): void {
    if (this.enemyAction !== name) this.enemyAction = name;
    if (this.enemyActionKind !== kind) this.enemyActionKind = kind;
    if (this.announceRevealed !== revealed) this.announceRevealed = revealed;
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

  setCutscene(cutscene: boolean): void {
    this.cutscene = cutscene;
  }

  setPaused(paused: string | null): void {
    this.paused = paused;
  }

  setOpening(opening: boolean): void {
    this.opening = opening;
  }

  setResult(result: BattleResult): void {
    this.result = result;
  }

  hurt(): void {
    this.hurtCount += 1;
  }

  /** An HP bar is over: nothing of it stays on the ring or the slots, and the enemy's HP is full again for the next. */
  clearRound(): void {
    this.held = 0;
    this.slots = Array.from({ length: SLOT_COUNT }, emptySlot);
    this.stances = this.stances.map((s) => ({ ...emptyStance(), bars: s.bars }));
    this.staggered = false;
    this.enemyAction = null;
    this.announceRevealed = 0;
    this.enemyHealth = this.enemyMaxHealth;
    this.ringHits = [];
    this.guarding = false;
    this.charging = null;
    // zones, armor and thorns are the HP bar's: none show until the next starts
    this.look = null;
  }

  reset(): void {
    this.paused = null;
    this.menu = false;
    this.clock = 0;
    this.held = 0;
    this.phase = 'between';
    this.round = 1;
    this.rounds = 1;
    this.active = 0;
    this.stances = Array.from({ length: STANCE_COUNT }, emptyStance);
    this.names = [];
    this.injuries = [];
    this.slots = Array.from({ length: SLOT_COUNT }, emptySlot);
    this.staggered = false;
    this.enemyAction = null;
    this.enemyActionKind = 'attack';
    this.announceStyle = 'plain';
    this.announceRevealed = 0;
    this.result = null;
    this.interlude = false;
    this.opening = false;
    this.hurtCount = 0;
    this.indicator = 0;
    this.ringHits = [];
    this.guarding = false;
    this.charging = null;
    this.look = null;
  }
}
