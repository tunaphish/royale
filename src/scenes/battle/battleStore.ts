import { makeAutoObservable } from 'mobx';
import type { LimbId } from '../../model/battle/types';
import type { ButtonMode, SlotView } from '../../model/battle/duel';
import type { MatchPhase } from '../../model/battle/match';
import type { AnnounceKind, BadgeView, HitMarker, LimbLook, PrepareView } from '../../model/battle/view';
import type { RingHit } from './Ring';

export type { ButtonMode, SlotView } from '../../model/battle/duel';
export type { AnnounceKind, HitMarker, PrepareView } from '../../model/battle/view';

/** A quadrant of the player's loadout, as its slot shows it: its active (if any) and its passives' icons. */
export interface LoadoutSlot {
  limb: LimbId;
  name: string | null;
  passives: { name: string; icon: string }[];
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

const STEPS = 60;
const step = (fraction: number): number => Math.round(Math.min(1, Math.max(0, fraction)) * STEPS) / STEPS;

const emptySlot = (): SlotView => ({ ready: false, committed: false, taps: 0, cooldown: 0, charges: 0, maxCharges: 0 });

const sameSlot = (a: SlotView, b: SlotView): boolean => a.ready === b.ready && a.committed === b.committed && a.taps === b.taps && a.cooldown === b.cooldown && a.charges === b.charges && a.maxCharges === b.maxCharges;

/**
 * The battle's state, and only state: the scene writes it every frame from
 * the match and its duel (`model/battle/match.ts`, `duel.ts`); `BattleView`
 * (React) and `BattleStage` (Phaser) read it, dumbly. Moments (a crit, a clash) aren't stored:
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
  /** Preparing before a round, fighting one, or over. */
  phase: MatchPhase = 'prepare';
  /** The round under way (or next), and how many there are. */
  round = 1;
  rounds = 1;
  /** What the preparation shows, while preparing. */
  prepare: PrepareView | null = null;
  /** Preparing: the quadrant whose picker is open over the stage (actives and its passives), if any. */
  picking: LimbId | null = null;
  /** Preparing: the enemy technique opened from its badge (an index into `prepare.enemy`), if any. */
  inspecting: number | null = null;
  /** Preparing: where each of the enemy's techniques (`prepare.enemy`, in order) sits beside the ring, as fractions of the stage. */
  prepareBadges: { x: number; y: number }[] = [];
  button: ButtonMode = 'idle';
  /** How far a charge has built, 0 to 1. */
  charge = 0;
  /** The player's quadrants, in quadrant order (the keys 1–4); set each round. */
  loadout: LoadoutSlot[] = [];
  /** The technique slots, by limb. */
  slots: Partial<Record<LimbId, SlotView>> = {};
  enemyTechniques: EnemyTechniqueView[] = [];
  /** The enemy's attack being announced at the top of the stage until its hits appear, or its stance (rest, rush) while it's up. */
  enemyAction: string | null = null;
  enemyActionKind: AnnounceKind = 'attack';
  /** How the enemy's attack announcements look (`EnemyDef.announceStyle`); set once a fight. */
  announceStyle: 'plain' | 'ink' = 'plain';
  /** How many letters of `enemyAction` have typed out. */
  announceRevealed = 0;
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

  /** Opens the picker on a quadrant (closing what's open), or closes it. */
  setPicking(limb: LimbId | null): void {
    this.picking = limb;
    if (limb) this.inspecting = null;
  }

  /** Opens an enemy technique from its badge (closing the picker), or closes it. */
  setInspecting(index: number | null): void {
    this.inspecting = index;
    if (index !== null) this.picking = null;
  }

  setPrepareBadges(places: { x: number; y: number }[]): void {
    const same = places.length === this.prepareBadges.length && places.every((p, i) => p.x === this.prepareBadges[i].x && p.y === this.prepareBadges[i].y);
    if (!same) this.prepareBadges = places;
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

  /** Sets a slot, rounded; only when something shown changed. */
  setSlot(key: LimbId, view: SlotView): void {
    const rounded: SlotView = { ...view, cooldown: step(view.cooldown) };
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

  /** The loadout's quadrant on a limb, if any. */
  quadrant(limb: LimbId): LoadoutSlot | undefined {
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
  setAnnounceStyle(style: 'plain' | 'ink'): void {
    this.announceStyle = style;
  }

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
    this.enemyTechniques = [];
    this.enemyAction = null;
    this.announceRevealed = 0;
    this.markers = [];
    this.enemyHealth = this.enemyMaxHealth;
    this.ringHits = [];
    this.guarding = false;
    this.charging = null;
    // wards, armor and thorns are picked each round: none show until the next starts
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
    this.prepareBadges = [];
    this.button = 'idle';
    this.charge = 0;
    this.slots = {};
    this.loadout = [];
    this.enemyTechniques = [];
    this.enemyAction = null;
    this.enemyActionKind = 'attack';
    this.announceStyle = 'plain';
    this.announceRevealed = 0;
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
