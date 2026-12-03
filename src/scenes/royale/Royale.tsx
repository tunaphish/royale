import * as Phaser from 'phaser';
import * as React from 'react';
import { reaction, runInAction } from 'mobx';
import ReactOverlay from '../../plugins/ReactOverlay';
import GameSession from '../../plugins/GameSession';
import type { FxSystem } from '../../fx/FxSystem';
import { Stage } from '../../stage/Stage';
import { ROYALE } from '../../data/royale';
import { characterName } from '../../data/characters';
import { SCHOOL } from '../../data/school';
import { advance } from '../../model/calendar';
import { startRun } from '../../model/royale/start';
import { narrate } from '../../model/royale/narrate';
import { applyRoyaleResult, resultOf, type RoyaleResult } from '../../model/royale/results';
import {
  act, actionTicks, canAct, chooseMeeting, choosePassing, dismissNotice, finishScene, isOver, resolveFight, type RunAction,
} from '../../model/royale/run';
import type { FightOutcome, MeetOption, RunContext, RunEvent, RunState } from '../../model/royale/types';
import type { BattleData } from '../battle/Battle';
import { StoryPlayer } from '../story/StoryPlayer';
import { RoyaleStore } from './royaleStore';
import { RoyaleView } from './RoyaleView';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Royale',
};

export type RoyaleData = { fight?: FightOutcome };

const FADE_MS = 500;
/** How long it takes to go to black before a story, and back from it. */
const SCENE_FADE_MS = 800;
/** The song that loops on the map. */
const ROYALE_MUSIC = 'palace';
/** Where the map's meetings happen, behind the map. */
const BACKGROUND = 'forest';

/**
 * Friday's royale (`docs/royale.md`): a turn-based run on a generated map,
 * on the same screen as stories. The map is drawn over the stage, actions are
 * in the box. Rules are in `model/royale/`; the run itself is plain data in
 * the save (`state.royale`), saved after every action, and this scene only
 * shows it and drives it. So it rebuilds from the run whenever it starts:
 * coming back from a fight (Battle hands over `{ fight }`), or a reload, which
 * goes straight back into a pending fight or story.
 */
export class Royale extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  session: GameSession;
  fx: FxSystem;
  store: RoyaleStore;
  player: StoryPlayer;

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.store = new RoyaleStore();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.session.save());
  }

  create(data: RoyaleData): void {
    // dev (`?scene=Royale`), or a save from before the run started: start one
    if (!this.state.royale) {
      this.state.setRoyale(startRun(this.state));
      this.session.save();
    }
    this.player = new StoryPlayer(this, new Stage(this, this.fx));
    this.player.store.setBackground(BACKGROUND);
    this.startMusic();
    // the stage darkens as rest sites go out; a met student stands on it
    const stop = reaction(
      () => ({ mood: this.mood, student: this.inStory ? undefined : this.onStage }),
      ({ mood, student }) => {
        if (this.store.inStory) return;
        this.fx.setMood(mood, { fade: 800 });
        this.player.store.setPortrait(student ? { character: student } : null);
      },
      { fireImmediately: true, equals: (a, b) => a.mood === b.mood && a.student === b.student },
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
    this.reactOverlay.create(<RoyaleView royale={this} />, this);
    this.cameras.main.fadeIn(FADE_MS);

    const pending = this.run.pending;
    if (data?.fight && pending?.kind === 'fight') {
      this.show(runInAction(() => resolveFight(this.run, this.ctx, data.fight!)));
    } else if (pending?.kind === 'scene') {
      void this.playScene();
    }
  }

  // #region Read by the view
  get state() {
    return this.session.state;
  }

  /** The run in progress. Always set while this scene runs. */
  get run(): RunState {
    return this.state.royale!;
  }

  get ctx(): RunContext {
    return { data: ROYALE, state: this.state };
  }

  get over(): boolean {
    return isOver(this.run);
  }

  get inStory(): boolean {
    return this.store.inStory;
  }

  /** The run's results, once it's over. */
  get result(): RoyaleResult | null {
    return this.over ? resultOf(this.run, ROYALE.tuning, this.state.gold) : null;
  }

  /** The student on the stage: the one being met or fought. */
  get onStage(): string | undefined {
    const { pending } = this.run;
    if (pending?.kind === 'meeting' || pending?.kind === 'passing') return pending.student;
    if (pending?.kind === 'fight') return pending.enemy.kind === 'student' ? pending.enemy.student : ROYALE.fauna[pending.enemy.fauna]?.enemy;
    return undefined;
  }

  /** Darker as rest sites go out. */
  get mood(): string {
    const { run } = this;
    const out = run.zones.filter((zone) => run.tick >= zone.outAt).length;
    if (run.tick >= ROYALE.tuning.zones.shrinkAt) return 'night';
    return out >= 2 ? 'dim' : 'flat';
  }

  name = (student: string): string => characterName(student);

  canAct(action: RunAction): boolean {
    return !this.store.inStory && !this.store.leaving && canAct(this.run, this.ctx, action);
  }

  ticks(action: RunAction): number {
    return actionTicks(action);
  }
  // #endregion

  // #region Called by the view
  hover(): void {
    this.sound.play('choice-hover');
  }

  /** Opens or closes the list of linked nodes to move to. */
  chooseMove(open: boolean): void {
    this.sound.play(open ? 'choice-select' : 'menu-exit');
    this.store.setMoving(open);
  }

  /** Picks a linked node to move to (on the map or in the list); the box offers how. */
  select(node: string | null): void {
    if (node && !this.canAct({ kind: 'move', to: node })) return;
    this.sound.play(node ? 'choice-select' : 'menu-exit');
    this.store.select(node);
  }

  /** Takes an action on the map. */
  do(action: RunAction): void {
    if (!this.canAct(action)) return;
    this.sound.play(action.kind === 'move' ? 'window-advance' : 'choice-select');
    this.store.setMoving(false);
    this.show(runInAction(() => act(this.run, this.ctx, action)));
  }

  meet(option: MeetOption): void {
    if (this.store.leaving) return;
    this.sound.play('choice-select');
    this.show(runInAction(() => chooseMeeting(this.run, this.ctx, option)));
  }

  passing(ambush: boolean): void {
    if (this.store.leaving) return;
    this.sound.play('choice-select');
    this.show(runInAction(() => choosePassing(this.run, this.ctx, ambush)));
  }

  /** Reads the next notice. */
  dismissNotice(): void {
    this.sound.play('window-advance');
    runInAction(() => dismissNotice(this.run));
    this.session.save();
  }

  /** Into Battle with the pending fight. It comes back to this scene with the outcome. */
  fight(): void {
    const { pending } = this.run;
    if (pending?.kind !== 'fight' || this.store.leaving) return;
    this.sound.play('battle-start');
    const { enemy } = pending;
    const data: BattleData = enemy.kind === 'student'
      ? { enemy: 'thief', dressAs: enemy.student, fleeable: true }
      : { enemy: ROYALE.fauna[enemy.fauna].enemy };
    this.leave('Battle', { ...data, hp: this.run.you.hp, ambush: pending.ambush, returnTo: 'Royale' });
  }

  /** After the results: they go into the game, and the next week starts at school. */
  finish(): void {
    const result = this.result;
    if (!result || this.store.leaving) return;
    this.sound.play('window-advance');
    runInAction(() => {
      applyRoyaleResult(this.state, result, ROYALE.tuning);
      this.state.setRoyale(null);
      const { calendar } = this.state;
      this.state.setTime(advance(calendar.time, calendar.lostSlots).time);
      this.state.setPlace(SCHOOL.home);
    });
    this.session.save();
    this.leave('School', { arrive: 'all' });
  }
  // #endregion

  /** Saves, and shows what happened in the box. A story it led to (a talk, a tent, an event node) plays. */
  private show(events: RunEvent[]): void {
    this.session.save();
    this.store.setLines(narrate(events, ROYALE, this.name));
    if (this.run.pending?.kind === 'scene' && !this.store.inStory) void this.playScene();
  }

  /** Plays the pending story (a talk, a tent, a node's event) through black, then what it did. */
  private async playScene(): Promise<void> {
    const { pending } = this.run;
    if (pending?.kind !== 'scene') return;
    this.store.setInStory(true);
    await this.player.fade('out', SCENE_FADE_MS);
    this.music?.pause();
    this.player.store.setPortrait(null);
    this.player.store.setBackground(null);
    await this.player.play(pending.story);
    await this.player.fade('out', SCENE_FADE_MS);
    this.player.reset();
    this.music?.resume();
    this.player.store.setBackground(BACKGROUND);
    this.store.setInStory(false);
    this.fx.setMood(this.mood, { fade: 0 });
    this.show(runInAction(() => finishScene(this.run, this.ctx)));
    void this.player.fade('in', SCENE_FADE_MS);
  }

  private music?: Phaser.Sound.BaseSound;

  private startMusic(): void {
    if (!this.cache.audio.exists(ROYALE_MUSIC)) return;
    const music = this.sound.add(ROYALE_MUSIC, { loop: true });
    this.music = music;
    music.play();
    this.player.onSong = () => {
      if (music.isPlaying) music.pause();
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      music.stop();
      music.destroy();
      this.music = undefined;
    });
  }

  private leave(scene: string, data: object): void {
    this.store.setLeaving(true);
    this.cameras.main.fadeOut(FADE_MS);
    this.time.delayedCall(FADE_MS, () => this.scene.start(scene, data));
  }
}
