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
import { ENEMIES, HIT_STOP_MS, duelRules } from '../../data/battle';
import { Duel, type DuelEvent } from '../../model/battle/duel';
import type { EnemyDef, LimbId } from '../../model/battle/types';
import { BattleViewModel } from '../../model/battle/view';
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
 * prototype fight, played from the main menu or `?scene=Battle`. URL params
 * come as strings, so numbers and flags are read loosely.
 */
export type BattleData = {
  /** A key in `ENEMIES`. */
  enemy?: string;
  /** A character the enemy is dressed as: their name and art on its moves (royale students, for now). */
  dressAs?: string;
  /** The player's HP going in; full if left out. */
  hp?: number | string;
  /** `you`: the player ambushed them and starts with a Skill unlock ready. `them`: they attack from the first moment. */
  ambush?: 'you' | 'them';
  /** Shows a Flee button. */
  fleeable?: boolean | string;
  /** A place to fight in (a school location or a royale place, as `#place` takes it), instead of the enemy's own background. */
  place?: string;
  /** With `place`: it's dark there (a royale place the lamps have left). */
  dark?: boolean | string;
  /** The scene to go back to when the fight ends, handed a `{ fight: FightOutcome }`. */
  returnTo?: string;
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
    case 'shatter':
      return HIT_STOP_MS.shatter;
    case 'enemy-online':
      return HIT_STOP_MS.cast;
    default:
      return 0;
  }
};

/**
 * The escalating duel (`docs/battle.md`), orchestrated. The rules are the
 * duel (`model/battle/duel.ts`), and how it looks is worked out from it by
 * `BattleViewModel` (`model/battle/view.ts`); what's drawn is `BattleStage`
 * (Phaser) and `BattleView` (React), both reading the store. This scene only
 * wires them: it feeds the duel input and time (holding still through
 * hit-stops), hands the stage the duel's moments, copies the duel's state to
 * the store, and handles the fight's start and end.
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
  /** Tells how the fight ended in the box, as a story (`battle-result.ink`). */
  player: StoryPlayer;
  /** Leaving for another scene: the one fade everywhere. */
  exit: SceneExit;
  duel: Duel;

  private battleStage: BattleStage;
  private view: BattleViewModel;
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
    this.duel = new Duel(duelRules(this.enemy), {
      health: Number.isFinite(hp) && hp > 0 ? hp : undefined,
      ambush: this.setup.ambush,
    });
    this.frameWall = performance.now();
    this.hitStopUntil = 0;

    this.store.reset();
    this.store.setEnemy(this.enemy.name, this.duel.enemy.health, this.enemy.health);
    this.store.setLoadout(this.duel.loadout.map((def) => ({ limb: def.limb, name: def.name })));
    this.store.setEnemyTechniques(
      this.enemy.techniques.map((def) => ({ name: def.name, icon: def.icon, limb: def.limb, online: false, stacks: 0, x: 0, y: 0 })),
    );
    this.view = new BattleViewModel(this.duel, LETTER_MS);
    this.battleStage = new BattleStage(this, this.fx, this.stage, this.store, this.enemy, !!this.setup.dressAs, (dark ? DARK_LOOK.mood : look?.mood) ?? 'dim');
    // the place's own lights, as the story stage shows them (they stop with the scene)
    for (const id of (dark ? DARK_LOOK.fx : look?.fx) ?? []) this.fx.play(id, { duration: 'infinite' });
    this.sync();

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
    // hit-stop: everything holds for a beat when a blow lands
    if (!this.duel.result && this.frameWall >= this.hitStopUntil) this.handle(this.duel.tick(delta));
    this.sync();
    this.battleStage.update();
  }

  // ---- input, from the view

  /** The action button went down. `timeStamp` is the pointer event's, to judge where the indicator was. */
  pressButton(timeStamp: number): void {
    this.handle(this.duel.pressButton(this.indicatorAt(timeStamp)));
  }

  /** The action button was let go: a tap goes off, a guard comes down, a charge goes off. */
  releaseButton(timeStamp: number): void {
    this.handle(this.duel.releaseButton(this.indicatorAt(timeStamp)));
  }

  /** A technique slot went down: holding an enabled one shatters it. */
  pressSlot(limb: LimbId): void {
    this.handle(this.duel.pressSlot(limb));
  }

  /** The held slot was let go: a quick tap enables a technique (with a Skill unlock ready), commits an enabled one, or unselects it. */
  releaseSlot(): void {
    this.handle(this.duel.releaseSlot());
  }


  /** Runs from the fight, if this one allows it. */
  flee(): void {
    if (!this.fleeable) return;
    this.sound.play('menu-exit');
    this.handle(this.duel.flee());
  }

  /** Fades out and goes back to the scene that started the fight, with how it went. */
  goBack(): void {
    const { returnTo } = this.setup;
    const { result } = this.duel;
    if (!returnTo || !result || this.exit.leaving) return;
    this.sound.play('choice-select');
    const fight = { outcome: result, hp: Math.ceil(this.duel.health), lastBlow: this.duel.lastBlow };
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
  private indicatorAt(timeStamp: number): number {
    const { indicator } = this.duel;
    // it isn't moving during a hit-stop
    if (timeStamp < this.hitStopUntil) return indicator;
    const offset = Phaser.Math.Clamp(timeStamp - this.frameWall, -MAX_TAP_OFFSET_MS, MAX_TAP_OFFSET_MS);
    return (((indicator + (this.duel.indicatorSpeed * offset) / 1000) % 360) + 360) % 360;
  }

  // ---- what happened

  /**
   * The duel's events: the hit-stop they call for, the HUD's counters (blows
   * that hurt, shatters, the result), and the moments themselves, to the stage.
   */
  private handle(events: DuelEvent[]): void {
    if (events.length === 0) return;
    let hitStop = 0;
    for (const event of events) {
      hitStop = Math.max(hitStop, hitStopFor(event));
      if (event.kind === 'hurt' && !event.blocked) this.store.hurt();
      if (event.kind === 'shatter') this.store.healed();
      if (event.kind === 'end') {
        this.store.setResult(event.result);
        // how it ended, told in the box; the way on shows once it's told
        void this.player.play(RESULT_STORY, { knot: event.result, them: this.enemy.character });
      }
    }
    if (hitStop > 0) this.hitStopUntil = Math.max(this.hitStopUntil, performance.now() + hitStop);
    this.battleStage.play(events);
  }

  /** Copies the duel's state, and how it looks (`BattleViewModel`), to the store, for `BattleView` and `BattleStage` to read. */
  private sync(): void {
    const { duel, store, view } = this;
    const { player } = duel.rules;
    view.update(this.stage.width, this.stage.height);
    store.setClock(duel.clock);
    store.setHealth(duel.health, player.health);
    store.setEnemy(this.enemy.name, duel.enemy.health);
    store.setStamina(duel.stamina, player.stamina.max, player.stamina.tapCost, duel.payment);
    store.setSkill(duel.skillProgress);
    store.setButton(duel.buttonMode, duel.charge ?? 0);
    for (const technique of duel.loadout) store.setSlot(technique.limb, duel.slotView(technique.limb));
    const { name, kind, revealed } = view.announcement;
    store.setAnnouncement(name, kind, revealed);
    store.setRing(duel.indicator, duel.hits, duel.guarding, duel.charge, view.look);
    for (let i = 0; i < view.badges.length; i++) store.setEnemyTechnique(i, view.badges[i]);
    store.setMarkers(view.markers);
  }
}
