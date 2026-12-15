import * as Phaser from 'phaser';
import * as React from 'react';
import { SceneExit } from '../common/sceneExit';
import GameSession from '../../plugins/GameSession';
import { StoryPlayer } from '../story/StoryPlayer';
import { StoryStore } from '../story/storyStore';
import { SceneSong } from '../common/sceneSong';
import ReactOverlay from '../../plugins/ReactOverlay';
import type { FxSystem } from '../../fx/FxSystem';
import { Stage } from '../../stage/Stage';
import { HIT_STOP_MS, MATCH_CONTENT } from '../../data/battle';
import { narrowContent, narrowEnemy } from '../../model/battle/narrow';
import { DRESSED_ROUND_STORY, ENEMIES } from '../../data/enemies';
import type { Duel, DuelEvent } from '../../model/battle/duel';
import { Match } from '../../model/battle/match';
import { LIMB_ORDER, type EnemyDef, type LimbId } from '../../model/battle/types';
import { BattleViewModel, prepareViewOf } from '../../model/battle/view';
import { LETTER_MS, placeLook } from '../story/StoryPlayer';
import { DARK_LOOK } from '../../data/royale/arena';
import { characterName } from '../../data/characters';
import { BattleStore } from './battleStore';
import { BattleStage } from './battleStage';
import { BattleView } from './BattleView';

/** The story that tells how a fight ended: a knot for each result (`won`, `lost`, `fled`). */
const RESULT_STORY = 'battle-result';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Battle',
};

/**
 * What a fight starts with. Everything is optional: with nothing set it's the
 * thief at full HP in its own forest, played from the main menu or `?scene=Battle`. URL params
 * come as strings, so numbers and flags are read loosely.
 */
export type BattleData = {
  /** A key in `ENEMIES`. */
  enemy?: string;
  /** A character the enemy is dressed as: their name and art on its moves (royale students, for now). */
  dressAs?: string;
  /** The player's HP going in; full if left out. */
  hp?: number | string;
  /** In the first round: `you`, the player ambushed them (their actives start cooling, the player's start ready); `them`, they attack from the first moment. */
  ambush?: 'you' | 'them';
  /** Shows a Flee button. */
  fleeable?: boolean | string;
  /** A place to fight in (a school location or a royale place, as `#place` takes it), instead of the enemy's own background. */
  place?: string;
  /** With `place`: it's dark there (a royale place the lamps have left). */
  dark?: boolean | string;
  /** The scene to go back to when the fight ends, handed a `{ fight: FightOutcome }`. */
  returnTo?: string;
  /** At most this many rounds, if fewer than the enemy's own (a duel week's training is 1, an elite 2). */
  rounds?: number;
  /** The player's max HP, if not `PLAYER.health` (a duel week's run). */
  maxHp?: number;
  /** The techniques and passives the player can pick from, by ID (a duel week's run); every one if left out. */
  owned?: string[];
  /** How many passives the opening takes, if not `OPENING_PASSIVES`. */
  passives?: number;
};

/** How long the screen fades in and out, like School's. */
/** Furthest a tap is judged from the last frame, either way (a stalled frame shouldn't move the judgement far). */
const MAX_TAP_OFFSET_MS = 100;

/** How long a moment freezes the battle (`HIT_STOP_MS`); 0 for one that doesn't. */
const hitStopFor = (event: DuelEvent): number => {
  switch (event.kind) {
    case 'strike':
      return event.charged ? HIT_STOP_MS.charged : event.crit ? HIT_STOP_MS.crit : HIT_STOP_MS.hit;
    case 'clash':
      return event.spill > 0 ? HIT_STOP_MS.clash : HIT_STOP_MS.cleanClash;
    case 'answer':
      return event.look === 'sweep' ? HIT_STOP_MS.sweep : event.look === 'parry' ? HIT_STOP_MS.cleanClash : HIT_STOP_MS.evade;
    case 'hurt':
      return event.blocked ? HIT_STOP_MS.blocked : HIT_STOP_MS.hurt;
    case 'stagger':
      return HIT_STOP_MS.stagger;
    case 'caught':
      return HIT_STOP_MS.caught;
    default:
      return 0;
  }
};

/**
 * The escalating duel in rounds (`docs/battle.md`), orchestrated. The rules
 * are the match (`model/battle/match.ts`: preparing, the rounds) and each
 * round's duel (`duel.ts`), and how they look is worked out by
 * `BattleViewModel` and `prepareViewOf` (`view.ts`); what's drawn is
 * `BattleStage` (Phaser) and `BattleView` (React), both reading the store.
 * This scene only wires them: it feeds the duel input and time (holding still
 * through hit-stops), hands the stage the duel's moments, copies the state to
 * the store, and moves the fight between preparing and rounds to its end.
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
  /** The round under way, if one is. */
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

  constructor() {
    super(sceneConfig);
  }

  init(data: BattleData): void {
    const enemy = ENEMIES[data.enemy ?? 'thief'];
    if (!enemy) throw new Error(`[Battle] no enemy "${data.enemy}" in data/battle.ts`);
    this.enemy = data.dressAs ? { ...enemy, name: characterName(data.dressAs), character: data.dressAs } : enemy;
    this.enemy = narrowEnemy(this.enemy, { rounds: Number(data.rounds) || undefined });
    this.setup = data;
    this.exit = new SceneExit(this);
  }

  /** The scene the fight goes back to, if it was started from one (the royale). */
  get returnTo(): string | undefined {
    return this.setup.returnTo;
  }

  /** Whether the player can run from this fight. */
  get fleeable(): boolean {
    const { fleeable } = this.setup;
    return fleeable === true || fleeable === 'true';
  }

  create(): void {
    this.stage = new Stage(this, this.fx);
    const look = this.setup.place ? placeLook(this.setup.place) : undefined;
    const dark = look && (this.setup.dark === true || this.setup.dark === 'true');
    // the story player owns what's on the stage, as in every story scene; the battle's stage poses on top of it
    const story = new StoryStore();
    story.setBackground(look?.background ?? this.enemy.background);
    story.setForeground(look?.foreground ?? null);
    story.setPortrait({ character: this.enemy.character });
    this.player = new StoryPlayer(this, this.stage, story);
    this.exit.fadeIn();

    const hp = Number(this.setup.hp);
    this.match = new Match(narrowContent(MATCH_CONTENT, this.setup), this.enemy, {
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
    this.battleStage = new BattleStage(this, this.fx, this.stage, this.store, this.enemy, !!this.setup.dressAs, (dark ? DARK_LOOK.mood : look?.mood) ?? 'dim');
    // the place's own lights, as the story stage shows them (they stop with the scene)
    for (const id of (dark ? DARK_LOOK.fx : look?.fx) ?? []) this.fx.play(id, { duration: 'infinite' });
    this.syncLoadout();
    this.syncPrepare();

    // music and the voicebox's blips are the sounds made with sound.add, so they must go when the scene does
    new SceneSong(this, this.enemy.music, { play: true });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.battleStage.destroy());

    // a new key each fight: the overlay renders the same view for this same scene on a restart,
    // and without it React keeps the old view, which never hands the new Stage its box
    this.fight += 1;
    this.reactOverlay.create(<BattleView key={this.fight} battle={this} />, this);
  }

  update(_time: number, delta: number): void {
    this.frameWall = performance.now();
    const { duel } = this;
    // hit-stop: everything holds for a beat when a blow lands
    if (duel && !duel.result && this.frameWall >= this.hitStopUntil) this.handle(duel.tick(delta));
    this.sync();
    this.battleStage.update();
  }

  // ---- preparing, from the view

  /** Picks the quadrant the next active goes on. */
  selectQuadrant(limb: LimbId): void {
    this.sound.play('choice-select');
    this.match.select(limb);
    this.syncPrepare();
  }

  /** Picks an active for the quadrant being placed: put there in the opening, taken there between rounds. */
  choose(id: string): void {
    const opening = this.match.opening;
    this.match.choose(id);
    if (opening) this.sound.play('choice-select');
    else if (this.match.taken) this.battleStage.took();
    this.syncLoadout();
    this.syncPrepare();
  }

  /** Picks a passive: on or off in the opening, taken between rounds. */
  choosePassive(id: string): void {
    const opening = this.match.opening;
    this.match.choosePassive(id);
    if (opening) this.sound.play('choice-select');
    else if (this.match.taken) this.battleStage.took();
    this.syncLoadout();
    this.syncPrepare();
  }

  /** Between rounds: shatters a limb to heal. */
  shatter(limb: LimbId): void {
    const healed = this.match.shatter(limb);
    this.battleStage.shattered(healed);
    this.store.setHealth(this.match.health, this.match.content.player.health);
    this.store.healed();
    this.syncLoadout();
    this.syncPrepare();
  }

  /** Starts the next round. */
  startRound(): void {
    const before = this.match.health;
    const duel = this.match.startRound();
    if (!duel) return;
    this.sound.play('battle-start');
    if (this.match.health > before) this.store.healed();
    this.duel = duel;
    this.view = new BattleViewModel(duel, LETTER_MS);
    this.hitStopUntil = 0;
    this.store.setEnemyTechniques(
      duel.enemy.loadout.map((def) => ({ name: def.name, icon: def.icon, limb: def.limb, online: true, stacks: 0, x: 0, y: 0 })),
    );
    this.store.setPrepare(null);
    this.battleStage.roundStarts();
    this.syncLoadout();
  }

  // ---- input, from the view

  /** The action button went down. `timeStamp` is the pointer event's, to judge where the indicator was. */
  pressButton(timeStamp: number): void {
    if (this.duel) this.handle(this.duel.pressButton(this.indicatorAt(this.duel, timeStamp)));
  }

  /** The action button was let go: a tap goes off, a guard comes down, a charge goes off. */
  releaseButton(timeStamp: number): void {
    if (this.duel) this.handle(this.duel.releaseButton(this.indicatorAt(this.duel, timeStamp)));
  }

  /** A technique slot was tapped: it goes on the button, or comes off it. */
  tapSlot(limb: LimbId): void {
    if (this.duel) this.handle(this.duel.tapSlot(limb));
  }

  /** Runs from the fight, if this one allows it. */
  flee(): void {
    if (!this.fleeable) return;
    this.sound.play('menu-exit');
    if (this.match.phase === 'round' && this.duel) this.handle(this.duel.flee());
    else {
      this.match.flee();
      this.finish();
    }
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
    this.scene.restart();
  }

  /** Fades out, like School, then goes back to the main menu. */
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
   * that hurt), and the moments themselves, to the stage. A round's end moves
   * the match on: to preparing the next, or to the fight's end.
   */
  private handle(events: DuelEvent[]): void {
    if (events.length === 0) return;
    let hitStop = 0;
    let ended = false;
    for (const event of events) {
      hitStop = Math.max(hitStop, hitStopFor(event));
      if (event.kind === 'hurt' && event.damage > 0) this.store.hurt();
      if (event.kind === 'clash' && event.spill > 0) this.store.hurt();
      if (event.kind === 'end') ended = true;
    }
    if (hitStop > 0) this.hitStopUntil = Math.max(this.hitStopUntil, performance.now() + hitStop);
    this.battleStage.play(events);
    if (ended) this.roundOver();
  }

  /** The round's duel is over: on to the talk between rounds and preparing the next, or the fight's end. */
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
   * Between rounds, before preparing: the enemy talks (its story's knot for
   * the round coming, where the player may answer), then shows the technique
   * it picked (`BattleStage.reveal`: the name, its pose and sound), then
   * goes back to its plain art for the player to prepare.
   */
  private async betweenRounds(): Promise<void> {
    const fight = this.fight;
    this.store.setInterlude(true);
    this.syncPrepare();
    const story = this.setup.dressAs ? DRESSED_ROUND_STORY : this.enemy.story;
    await this.player.play(story, { knot: `round_${this.match.round}`, them: this.enemy.character });
    const pick = this.match.enemyPick;
    if (fight !== this.fight || !this.scene.isActive()) return;
    if (pick) await this.battleStage.reveal(this.match.content.enemyTechniques[pick.id]);
    if (fight !== this.fight || !this.scene.isActive()) return;
    this.store.setInterlude(false);
    this.syncPrepare();
  }

  /** The fight is over: how it ended, told in the box; the way on shows once it's told. */
  private finish(): void {
    const { result } = this.match;
    if (!result) return;
    this.store.setPrepare(null);
    this.store.setResult(result);
    void this.player.play(RESULT_STORY, { knot: result, them: this.enemy.character });
  }

  /** The player's quadrants, as the slots show them: the active and the passives on each. */
  private syncLoadout(): void {
    const { match } = this;
    const { passives } = match.content;
    this.store.setLoadout(
      LIMB_ORDER.map((limb) => {
        return {
          limb,
          name: match.techniqueOn(limb).name,
          passives: match.passivesOn(limb).map((id) => ({ name: passives[id].name, icon: passives[id].icon })),
        };
      }),
    );
  }

  private syncPrepare(): void {
    const { match, store } = this;
    store.setPhase(match.phase, match.round, match.enemy.rounds);
    store.setHealth(match.health, match.content.player.health);
    store.setPrepare(match.phase === 'prepare' && !store.interlude ? prepareViewOf(match) : null);
  }

  /** Copies the round's state, and how it looks (`BattleViewModel`), to the store, for `BattleView` and `BattleStage` to read. */
  private sync(): void {
    const { duel, store, view } = this;
    store.setPhase(this.match.phase, this.match.round, this.match.enemy.rounds);
    if (!duel || !view) return;
    const { player } = duel.rules;
    view.update(this.stage.width, this.stage.height);
    store.setClock(duel.clock);
    store.setHealth(duel.health, player.health);
    store.setEnemy(this.enemy.name, duel.enemy.health);
    store.setButton(duel.buttonMode, duel.charge ?? 0);
    for (const technique of duel.loadout) store.setSlot(technique.limb, duel.slotView(technique.limb));
    const { name, kind, revealed } = view.announcement;
    store.setAnnouncement(name, kind, revealed);
    store.setRing(duel.indicator, duel.hits, duel.guarding, duel.charge, view.look);
    for (let i = 0; i < view.badges.length; i++) store.setEnemyTechnique(i, view.badges[i]);
    store.setMarkers(view.markers);
  }
}
