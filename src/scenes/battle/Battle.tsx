import type { HudBag } from '../ui/Hud';
import * as Phaser from 'phaser';
import * as React from 'react';
import { SceneExit } from '../common/sceneExit';
import GameSession from '../../plugins/GameSession';
import { StoryPlayer } from '../story/StoryPlayer';
import { StoryStore } from '../story/storyStore';
import { SceneSong } from '../common/sceneSong';
import { SongClock } from '../common/songClock';
import { CUTSCENES, type CutsceneDef } from '../../data/cutscenes';
import ReactOverlay from '../../plugins/ReactOverlay';
import type { FxSystem } from '../../fx/FxSystem';
import { Stage } from '../../stage/Stage';
import { HIT_STOP_MS, MATCH_CONTENT, TEST_LOADOUT } from '../../data/battle';
import { FIGHT_CLOSE_UP, OPENING } from '../../data/battleLook';
import { narrowContent, narrowEnemy } from '../../model/battle/narrow';
import { DRESSED_ROUND_STORY, ENEMIES, SHELVED_ENEMIES } from '../../data/enemies';
import type { Duel, DuelEvent } from '../../model/battle/duel';
import { Match } from '../../model/battle/match';
import { SLOT_COUNT, STANCE_COUNT, type EnemyDef } from '../../model/battle/types';
import { BattleViewModel } from '../../model/battle/view';
import { LETTER_MS, placeLook } from '../story/StoryPlayer';
import { characterName } from '../../data/characters';
import { BattleStore } from './battleStore';
import { BattleStage } from './battleStage';
import { impactOf } from './impactOf';
import { BattleView } from './BattleView';
import type { Settings } from '../../state/saves';

/** The story that tells how a fight ended: a knot for each result (`won`, `lost`, `fled`). */
const RESULT_STORY = 'battle-result';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Battle',
};

/**
 * What a fight starts with. Everything is optional: with nothing set it's the
 * knight at full HP in her own forest, played from the main menu or `?scene=Battle`. URL params
 * come as strings, so numbers and flags are read loosely.
 */
export type BattleData = {
  /** A key in `ENEMIES` (or, in dev builds, `SHELVED_ENEMIES`). */
  enemy?: string;
  /** A character the enemy is dressed as: their name and art on its moves (a duel week's cast, for now). */
  dressAs?: string;
  /** The player's HP going in; full if left out. */
  hp?: number | string;
  /** In the first round: `you`, the player ambushed them (the player's ATB starts full); `them`, they attack from the first moment. */
  ambush?: 'you' | 'them';
  /** Shows a Flee button. */
  fleeable?: boolean | string;
  /** A place to fight in (as `#place` takes it, `data/places.ts`), instead of the enemy's own background. */
  place?: string;
  /** A scene that plays itself first (a key in `CUTSCENES`), the fight starting on its song's drop. */
  cutscene?: string;
  /** Fighting it again: the scene isn't played twice, only the opening, its song from there. */
  again?: boolean;
  /** The scene to go back to when the fight ends, handed a `{ fight: FightOutcome }`. */
  returnTo?: string;
  /** At most this many rounds, if fewer than the enemy's own (a duel week's training is 1, an elite 2). */
  rounds?: number;
  /** The player's max HP, if not `PLAYER.health` (a duel week's run). */
  maxHp?: number;
  /** The player's loadout: three stances of four action IDs (a duel week's run); `TEST_LOADOUT` if left out. */
  stances?: (string | null)[][];
  /** The named stance each of the three is (keys in `STANCES`); all plain if left out (`TEST_LOADOUT`'s with its stances). */
  named?: (string | null)[];
  /** The injury in each slot (keys in `INJURIES`); none if left out. */
  injuries?: (string | null)[][];
  /** The run's gold, potions and relics for the HUD (a duel week's); the HUD shows only HP and the menu without them. */
  hud?: HudBag;
};

/** Furthest a tap is judged from the last frame, either way (a stalled frame shouldn't move the judgement far). */
const MAX_TAP_OFFSET_MS = 100;

/** How long a moment freezes the battle (`HIT_STOP_MS`); 0 for one that doesn't. */
const hitStopFor = (event: DuelEvent): number => Math.max(plainHitStop(event), impactOf(event) ? HIT_STOP_MS.big : 0);

const plainHitStop = (event: DuelEvent): number => {
  switch (event.kind) {
    case 'strike':
      return event.charged ? HIT_STOP_MS.charged : event.crit ? HIT_STOP_MS.crit : HIT_STOP_MS.hit;
    case 'evade':
      return HIT_STOP_MS.evade;
    case 'cut':
      return HIT_STOP_MS.crit;
    case 'hurt':
      return event.blocked ? HIT_STOP_MS.blocked : HIT_STOP_MS.hurt;
    case 'warded':
    case 'held':
      return HIT_STOP_MS.blocked;
    case 'settled':
      return event.damage > 0 ? HIT_STOP_MS.hurt : 0;
    case 'daze':
      return HIT_STOP_MS.daze;
    case 'stagger':
      return HIT_STOP_MS.stagger;
    case 'interrupt':
      return HIT_STOP_MS.interrupt;
    case 'cast-hit':
      return HIT_STOP_MS.castHit;
    case 'ward-break':
      return HIT_STOP_MS.wardBreak;
    case 'fizzle':
      return HIT_STOP_MS.fizzle;
    case 'magic':
      return HIT_STOP_MS.magic;
    case 'exhausted':
      return HIT_STOP_MS.exhausted;
    default:
      return 0;
  }
};

/**
 * The battle (`docs/living/battle.md`), orchestrated. The rules are the match
 * (`model/battle/match.ts`: the HP bars) and each HP bar's duel (`duel.ts`),
 * and how they look is worked out by `BattleViewModel` (`view.ts`); what's
 * drawn is `BattleStage` (Phaser) and `BattleView` (React), both reading the
 * store. This scene only wires them: it feeds the duel input and time
 * (holding still through hit-stops), hands the stage the duel's moments,
 * copies the state to the store, and moves the fight from HP bar to HP bar to its end.
 *
 * Clocks: a hit-stop freezes the duel, so everything drawn from battle time
 * (the ring, its flashes, countdowns, the announcement) holds still. Impact
 * feedback (popups, the enemy's shake, FX) plays through it, on Phaser's
 * clock. `hitStopUntil` is on `performance.now()`, the clock pointer events'
 * `timeStamp`s use, so taps during a hit-stop are judged where it froze.
 */
export class Battle extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  session: GameSession;
  fx: FxSystem;
  /** Made once and reset each fight. */
  readonly store = new BattleStore();
  /** The view reports the stage's box to it. */
  stage: Stage;
  /** Plays the enemy's talk between rounds (`EnemyDef.story`) and how the fight ended (`battle-result.ink`) in the box. */
  player: StoryPlayer;
  /** Leaving for another scene: the one fade everywhere. */
  exit: SceneExit;
  match: Match;
  /** The HP bar under way, if one is. */
  duel: Duel | null = null;

  private battleStage: BattleStage;
  private view: BattleViewModel | null = null;
  private enemy: EnemyDef;
  /** `performance.now()` at the last frame, to judge taps between frames. */
  private frameWall = 0;
  /** `performance.now()` a hit-stop ends at: until then the battle holds still. */
  private hitStopUntil = 0;
  /** Counts fights, to remount the view on each (see `create`). */
  private fight = 0;
  private setup: BattleData = {};
  /** The scene before the fight, if it has one, its song and the song's time. */
  private cutscene: CutsceneDef | null = null;
  private song: SceneSong;
  private songClock: SongClock | null = null;
  /** How much of the opening has played, by the song's time. */
  private openedMs = 0;

  constructor() {
    super(sceneConfig);
  }

  init(data: BattleData): void {
    const id = data.enemy ?? 'knight';
    // dev builds can fight the shelved ones too (`?scene=Battle&enemy=beast`), to try effects on them
    const enemy = ENEMIES[id] ?? (import.meta.env.DEV ? SHELVED_ENEMIES[id] : undefined);
    if (!enemy) throw new Error(`[Battle] no enemy "${id}" in data/enemies`);
    this.enemy = data.dressAs ? { ...enemy, name: characterName(data.dressAs), character: data.dressAs } : enemy;
    this.enemy = narrowEnemy(this.enemy, { rounds: Number(data.rounds) || undefined });
    this.setup = data;
    this.cutscene = data.cutscene ? CUTSCENES[data.cutscene] ?? null : null;
    if (data.cutscene && !this.cutscene) throw new Error(`[Battle] no cutscene "${data.cutscene}" in data/cutscenes.ts`);
    this.exit = new SceneExit(this);
  }

  /** The scene the fight goes back to, if it was started from one (the duel week). */
  get returnTo(): string | undefined {
    return this.setup.returnTo;
  }

  /** Whether the player can run from this fight. */
  get fleeable(): boolean {
    const { fleeable } = this.setup;
    return fleeable === true || fleeable === 'true';
  }

  create(): void {
    this.stage = new Stage(this, this.fx, FIGHT_CLOSE_UP);
    // the place's art only: a fight has its own light (`BATTLE_MOOD`), so the enemy is in shadow wherever it is
    const look = this.setup.place ? placeLook(this.setup.place) : undefined;
    // the story player owns what's on the stage, as in every story scene; the battle's stage poses on top of it
    const story = new StoryStore();
    story.setBackground(this.cutscene?.background ?? look?.background ?? this.enemy.background);
    story.setForeground(look?.foreground ?? null);
    story.setPortrait({ character: this.enemy.character });
    this.player = new StoryPlayer(this, this.stage, story);
    this.exit.fadeIn();

    const hp = Number(this.setup.hp);
    this.match = new Match(narrowContent(MATCH_CONTENT, { maxHp: this.setup.maxHp }), this.enemy, { stances: this.setup.stances ?? TEST_LOADOUT.stances, named: this.setup.stances ? this.setup.named : this.setup.named ?? TEST_LOADOUT.named, injuries: this.setup.injuries }, {
      health: Number.isFinite(hp) && hp > 0 ? hp : undefined,
      ambush: this.setup.ambush,
    });
    this.duel = null;
    this.view = null;
    this.frameWall = performance.now();
    this.hitStopUntil = 0;

    this.store.reset();
    this.store.setEnemy(this.enemy.name, this.enemy.health, this.enemy.health);
    this.store.setAnnounceStyle(this.enemy.announceStyle ?? 'plain');
    // music and the voicebox's blips are the sounds made with sound.add, so they must go when the scene does
    this.song = new SceneSong(this, this.cutscene?.song ?? this.enemy.music);
    this.battleStage = new BattleStage(this, this.fx, this.stage, this.store, this.enemy, !!this.setup.dressAs);
    this.syncLoadout();
    this.store.setHealth(this.match.health, this.match.content.player.health);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.battleStage.destroy());
    if (import.meta.env.DEV) {
      window.addEventListener('keydown', this.onKeyDown);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', this.onKeyDown));
    }

    // a new key each fight: the overlay renders the same view for this same scene on a restart,
    // and without it React keeps the old view, which never hands the new Stage its box
    this.fight += 1;
    this.reactOverlay.create(<BattleView key={this.fight} battle={this} />, this);
    // the first HP bar starts when the opening is over (`OPENING`)
    this.store.setOpening(true);
    this.startCutscene();
  }

  update(_time: number, delta: number): void {
    this.frameWall = performance.now();
    const { duel } = this;
    // hit-stop: everything holds for a beat when a blow lands
    if (duel && !duel.result && this.frameWall >= this.hitStopUntil) this.handle(duel.tick(delta));
    if (this.battleStage.open(this.openingStep(delta))) this.opened();
    this.sync();
    this.battleStage.update();
  }

  /** Where a cutscene's song is when the fight starts to open, so that it starts on the drop. */
  private get opensAt(): number {
    return (this.cutscene?.dropMs ?? 0) - OPENING.times.fight;
  }

  /** The scene before the fight, playing itself to its song; fighting it again starts the song where the opening does. */
  private startCutscene(): void {
    const { cutscene } = this;
    this.openedMs = 0;
    this.songClock = cutscene && new SongClock(this.song, this.setup.again ? this.opensAt : -(cutscene.leadMs ?? 0));
    if (!cutscene || this.setup.again) return;
    this.store.setCutscene(true);
    const clock = this.songClock!;
    const fight = this.fight;
    void this.player.play(cutscene.story, { them: this.enemy.character, clock: () => clock.at }).then(() => {
      if (fight === this.fight) this.store.setCutscene(false);
    });
  }

  /** How much of the opening this frame brings: with a cutscene, as much as its song says. */
  private openingStep(delta: number): number {
    if (!this.songClock || !this.store.opening) return delta;
    const due = Math.max(this.songClock.step(delta) - this.opensAt, 0);
    const step = due - this.openedMs;
    this.openedMs = due;
    return step;
  }

  /**
   * Dev builds: a tap or Space holds a cutscene and the opening after it, to
   * look at a shot, and lets it go again. The whole game stops, its sound too,
   * and picks up where it was.
   */
  private togglePause(): void {
    const { store, game, sound } = this;
    if (store.paused === null) {
      const still = this.player.store.still;
      store.setPaused(`${((this.songClock?.at ?? 0) / 1000).toFixed(2)}s  ${still ?? 'rig'}`);
      sound.pauseAll();
      game.loop.sleep();
    } else {
      store.setPaused(null);
      game.loop.wake(true);
      sound.resumeAll();
    }
  }

  /** Whether `togglePause` can be used now. */
  private get pausable(): boolean {
    return import.meta.env.DEV && this.store.opening && this.cutscene !== null && !this.setup.again;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.code !== 'Space' || event.repeat || !this.pausable) return;
    event.preventDefault();
    this.togglePause();
  };

  /** A tap on the stage while the fight opens: straight to it. Not in a cutscene, nor the opening after it (in dev builds, that pauses it). */
  skipOpening(): void {
    if (this.pausable) {
      this.togglePause();
      return;
    }
    if (!this.store.opening || (this.cutscene && !this.setup.again)) return;
    if (!this.battleStage.skipOpening()) return;
    if (this.cutscene) this.song.start(this.cutscene.dropMs);
    this.opened();
  }

  /** The opening is over: the song, the indicator and the fight start together. A cutscene's song is already playing, and drops here. */
  private opened(): void {
    this.store.setOpening(false);
    if (!this.cutscene) this.song.start(OPENING.songFromMs);
    this.startRound();
  }

  /** Starts the next HP bar. */
  private startRound(): void {
    const duel = this.match.startRound();
    if (!duel) return;
    this.sound.play('battle-start');
    this.duel = duel;
    this.view = new BattleViewModel(duel, LETTER_MS);
    this.hitStopUntil = 0;
    this.battleStage.roundStarts();
    this.store.setActive(duel.active);
  }

  // ---- input, from the view

  /** Where the indicator was at a pointer event's `timeStamp`: what a press is judged by. */
  aim(timeStamp: number): number {
    return this.duel ? this.indicatorAt(this.duel, timeStamp) : 0;
  }

  /** A finger is down on a slot, and might be a press or a swipe: blows due now wait a moment for it. */
  awaitPress(awaiting: boolean): void {
    if (this.duel) this.duel.awaitingPress = awaiting;
  }

  /** A slot of the active stance was pressed, with the indicator at `angle` as the finger went down (`aim`). */
  pressSlot(slot: number, angle: number): void {
    if (this.duel) this.handle(this.duel.pressSlot(slot, angle));
  }

  /** A slot was let go: a hold under way on it ends (a charge goes off). */
  releaseSlot(slot: number, timeStamp: number): void {
    if (this.duel) this.handle(this.duel.releaseSlot(slot, this.indicatorAt(this.duel, timeStamp)));
  }

  /** Switches to a stance (a tap on its bar): casts under way are lost. */
  switchStance(stance: number): void {
    if (this.duel) this.handle(this.duel.switchStance(stance));
  }

  /** A swipe across the controls: `1` to the next, `-1` to the one before, going round. */
  swipeStance(by: 1 | -1): void {
    if (this.duel) this.switchStance((this.duel.active + by + STANCE_COUNT) % STANCE_COUNT);
  }

  /** Runs from the fight, if this one allows it. */
  flee(): void {
    if (!this.fleeable) return;
    this.sound.play('menu-exit');
    if (this.match.phase === 'round' && this.duel) this.handle(this.duel.flee());
  }

  /** Fades out and goes back to the scene that started the fight, with how it went. */
  goBack(): void {
    const { returnTo } = this.setup;
    const { result } = this.match;
    if (!returnTo || !result || this.exit.leaving) return;
    this.sound.play('choice-select');
    const fight = { outcome: result, hp: Math.ceil(this.match.health), lastBlow: this.match.lastBlow };
    this.exit.to(returnTo, { fight });
  }

  restart(): void {
    this.sound.play('choice-select');
    this.scene.restart({ ...this.setup, again: true });
  }

  /** Opens and closes the menu (settings, the way out), from the HUD's button: only once the fight is over. */
  toggleMenu(): void {
    if (!this.store.menu && !this.store.canMenu) return;
    this.sound.play('choice-select');
    this.store.setMenu(!this.store.menu);
  }

  updateSettings(changes: Partial<Settings>): void {
    this.session.updateSettings(changes);
  }

  /** The run's gold, potions and relics, if a run started this fight. */
  get hud(): BattleData['hud'] {
    return this.setup.hud;
  }

  /** Fades out, like every scene, then goes back to the main menu. */
  leave(): void {
    if (this.exit.leaving) return;
    this.sound.play('choice-select');
    this.exit.to('MainMenu');
  }

  /** Where the indicator was at a pointer event's time, working from the last frame. */
  private indicatorAt(duel: Duel, timeStamp: number): number {
    const { indicator } = duel;
    // it isn't moving during a hit-stop
    if (timeStamp < this.hitStopUntil) return indicator;
    const offset = Phaser.Math.Clamp(timeStamp - this.frameWall, -MAX_TAP_OFFSET_MS, MAX_TAP_OFFSET_MS);
    return (((indicator + (duel.indicatorSpeed * offset) / 1000) % 360) + 360) % 360;
  }

  // ---- what happened

  /**
   * The duel's events: the hit-stop they call for, the HUD's counters (blows
   * that hurt), and the moments themselves, to the stage. An HP bar's end
   * moves the match on: to the next, or to the fight's end.
   */
  private handle(events: DuelEvent[]): void {
    if (events.length === 0) return;
    let hitStop = 0;
    let ended = false;
    for (const event of events) {
      hitStop = Math.max(hitStop, hitStopFor(event));
      if ((event.kind === 'hurt' || event.kind === 'settled') && event.damage > 0) this.store.hurt();
      if (event.kind === 'end') ended = true;
    }
    if (hitStop > 0) this.hitStopUntil = Math.max(this.hitStopUntil, performance.now() + hitStop);
    this.battleStage.play(events);
    if (ended) this.roundOver();
  }

  /** The HP bar's duel is over: on to the talk between bars and the next, or the fight's end. */
  private roundOver(): void {
    this.match.endRound();
    if (this.match.phase === 'over') {
      this.finish();
      return;
    }
    this.duel = null;
    this.view = null;
    this.store.clearRound();
    this.syncLoadout();
    void this.betweenRounds();
  }

  /**
   * Between HP bars: the enemy talks (its story's knot for the bar coming,
   * where the player may answer), then shows the technique it picked
   * (`BattleStage.reveal`: the name, its pose and sound), then the next bar starts.
   */
  private async betweenRounds(): Promise<void> {
    const fight = this.fight;
    this.store.setInterlude(true);
    this.syncPhase();
    const story = this.cutscene?.story ?? (this.setup.dressAs ? DRESSED_ROUND_STORY : this.enemy.story);
    await this.player.play(story, { knot: `round_${this.match.round}`, them: this.enemy.character });
    const pick = this.match.enemyPick;
    if (fight !== this.fight || !this.scene.isActive()) return;
    if (pick) await this.battleStage.reveal(this.match.content.enemyTechniques[pick.id]);
    if (fight !== this.fight || !this.scene.isActive()) return;
    this.store.setInterlude(false);
    this.startRound();
  }

  /** The fight is over: how it ended, told in the box; the way on shows once it's told. */
  private finish(): void {
    const { result } = this.match;
    if (!result) return;
    this.store.setResult(result);
    void this.player.play(this.cutscene?.story ?? RESULT_STORY, { knot: result, them: this.enemy.character });
  }

  /** What's in the player's slots, by name, as the controls show them. */
  private syncLoadout(): void {
    const { match } = this;
    this.store.setNames(match.loadout.stances.map((ids, stance) => ids.map((_, slot) => match.actionIn(stance, slot)?.name ?? null)), match.loadout.named.map((_, stance) => match.stanceIn(stance)?.name ?? null), match.loadout.injuries.map((ids, stance) => ids.map((_, slot) => match.injuryIn(stance, slot)?.name ?? null)));
  }

  private syncPhase(): void {
    const { match, store } = this;
    store.setPhase(match.phase, match.round, match.enemy.rounds);
    store.setHealth(match.health, match.content.player.health);
  }

  /** Copies the HP bar's state, and how it looks (`BattleViewModel`), to the store, for `BattleView` and `BattleStage` to read. */
  private sync(): void {
    const { duel, store, view } = this;
    store.setPhase(this.match.phase, this.match.round, this.match.enemy.rounds);
    if (!duel || !view) return;
    const { player } = duel.rules;
    view.update();
    store.setClock(duel.clock);
    store.setHealth(duel.health, player.health);
    store.setHeld(duel.held);
    store.setEnemy(this.enemy.name, duel.enemy.health);
    store.setActive(duel.active);
    for (let i = 0; i < STANCE_COUNT; i++) store.setStance(i, duel.stanceView(i));
    for (let slot = 0; slot < SLOT_COUNT; slot++) store.setSlot(slot, duel.slotView(duel.active, slot));
    store.setStaggered(duel.enemy.staggered);
    const { name, kind, revealed } = view.announcement;
    store.setAnnouncement(name, kind, revealed);
    store.setRing(duel.indicator, duel.hits, duel.blocking, duel.charge, view.look);
  }
}
