import * as Phaser from 'phaser';
import * as React from 'react';
import { runInAction } from 'mobx';
import ReactOverlay from '../../plugins/ReactOverlay';
import GameSession from '../../plugins/GameSession';
import type { FxSystem } from '../../fx/FxSystem';
import { Stage } from '../../stage/Stage';
import { ROYALE } from '../../data/royale';
import { ENEMIES } from '../../data/battle';
import { characterName } from '../../data/characters';
import { ROYALE_TEXT as T } from '../../data/royale/text';
import { ON_MAP } from '../../model/school';
import { advance } from '../../model/calendar';
import { startRun } from '../../model/royale/start';
import { narrate } from '../../model/royale/narrate';
import { applyRoyaleResult, resultOf } from '../../model/royale/results';
import { exitsFrom, placeDark, type Exit } from '../../model/royale/arena';
import { fightSetup, nextStep, startProgress, type Progress } from '../../model/royale/flow';
import { royaleView } from '../../model/royale/view';
import {
  available, canAct, dismissNotice, drinkPotion, finishStorylet, go, introduce, isOver, pickStorylet, play, resolveFight, storyletOf, type StoryAnswer,
} from '../../model/royale/run';
import type { Dealt, FightOutcome, RunContext, RunEvent, RunState } from '../../model/royale/types';
import type { BattleData } from '../battle/Battle';
import { StoryPlayer, type PlayOptions } from '../story/StoryPlayer';
import { Rewards } from '../school/Rewards';
import { royaleInk, type RoyaleInkHost } from './royaleInk';
import { RoyaleStage } from './royaleStage';
import { RoyaleStore } from './royaleStore';
import { RoyaleView } from './RoyaleView';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Royale',
};

export type RoyaleData = { fight?: FightOutcome };

const FADE_MS = 500;

/**
 * Friday's royale on the Old Campus (`docs/royale-arena.md`), orchestrated,
 * the way Battle is. The rules are `model/royale/` (the run is plain data in
 * the save, `state.royale`, saved after every beat); the order things play
 * out at a place is `nextStep` (`model/royale/flow.ts`), and how the box and
 * the travel menu look is `royaleView` (`model/royale/view.ts`), both pure.
 * What's drawn is `RoyaleStage` (the place, who's on it, rewards, the song)
 * and `RoyaleView` (React, reading the store). This scene only wires them:
 * it runs the steps (`settle`), calls the rules in actions, saves, hands the
 * stage their events and copies the view model to the store.
 *
 * It rebuilds from the run whenever it starts: coming back from a fight
 * (Battle hands over `{ fight }`), or a reload, which goes straight back into
 * a pending fight or storylet.
 */
export class Royale extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  session: GameSession;
  fx: FxSystem;
  store: RoyaleStore;
  player: StoryPlayer;
  rewards: Rewards;

  private stage: RoyaleStage;
  /** Where the player has got to at their place (arrived, picked), outside the run. */
  private progress: Progress;
  /** A fight the playing storylet asked for (`start_fight` in ink), started when it ends. */
  private answer?: StoryAnswer;
  /** `settle` is running. */
  private settling = false;

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.store = new RoyaleStore();
    this.settling = false;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.session.save());
  }

  create(data: RoyaleData): void {
    // dev (`?scene=Royale`), or a save from before the run started: start one
    if (!this.state.royale) {
      this.state.setRoyale(startRun(this.state));
      this.session.save();
    }
    this.player = new StoryPlayer(this, new Stage(this, this.fx));
    this.rewards = new Rewards(this, this.player.stage);
    this.player.onRewards = (changes) => this.rewards.showChanges(changes, this.state.gold);
    this.stage = new RoyaleStage(this, this.player, this.rewards);
    this.player.royale = royaleInk(this.inkHost);
    this.sync();
    this.reactOverlay.create(<RoyaleView royale={this} />, this);

    const fighting = this.run.pending?.kind === 'fight';
    const back = !!data?.fight && fighting;
    this.progress = startProgress(this.run, { fromFight: back });
    if (fighting) {
      // back from Battle, or a reload before a fight: the place, at once, with whoever it was
      this.stage.showPlace(this.here, { dark: this.hereDark, onStage: this.onStage });
      this.cameras.main.fadeIn(FADE_MS);
      if (back) {
        this.show(runInAction(() => resolveFight(this.run, this.ctx, data.fight!)));
        // whoever it was is out, or gone (fleeing moves the player, so they arrive again)
        this.stage.setPortrait(null);
      }
    } else {
      void this.player.fade('out', 0);
    }
    void this.settle();
  }

  // #region The run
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

  /** The ways out from here (for the console: `royale.scene('Royale').exits`). */
  get exits(): Exit[] {
    return exitsFrom(this.run, ROYALE, this.state, this.here);
  }

  /** The storylets that can be played here now (for the console). */
  get storylets(): Dealt[] {
    return available(this.run, this.ctx);
  }

  private get here(): string {
    return this.run.you.place;
  }

  private get hereDark(): boolean {
    return placeDark(this.run, ROYALE.arena, this.here);
  }

  /** Who's on the stage while a fight waits: the student or creature. */
  private get onStage(): string | null {
    const { pending } = this.run;
    if (pending?.kind !== 'fight') return null;
    return pending.enemy.kind === 'student' ? pending.enemy.student : ROYALE.fauna[pending.enemy.fauna]?.enemy ?? null;
  }

  /** The player can pick something: their move on screen, and nothing waiting in the run. */
  private get canAct(): boolean {
    return this.store.canPick && canAct(this.run);
  }

  private name = (student: string): string => characterName(student);
  // #endregion

  // #region Called by the view
  hover(): void {
    this.sound.play('choice-hover');
  }

  /** Opens the travel menu (leaving), or closes it (staying). */
  openTravel(open: boolean): void {
    if (open && !this.canAct) return;
    this.sound.play(open ? 'choice-select' : 'menu-exit');
    this.store.setScreen(open ? 'travel' : 'here');
  }

  /** Goes through a passage (from the travel menu's list, or tapping a place on its map), and arrives there. */
  go(passage: string): void {
    if (!this.canAct) return;
    const events = runInAction(() => go(this.run, this.ctx, passage));
    if (events.length === 0) return;
    this.sound.play('window-advance');
    this.store.setLines([]);
    this.show(events);
    void this.settle();
  }

  /** Plays one of the storylets left here. */
  play(dealt: Dealt): void {
    if (!this.canAct) return;
    if (!runInAction(() => play(this.run, this.ctx, dealt))) return;
    this.sound.play('choice-select');
    this.session.save();
    this.store.setLines([]);
    void this.settle();
  }

  /** Drinks a potion, in the travel menu. */
  drinkPotion(): void {
    if (!this.canAct) return;
    const events = runInAction(() => drinkPotion(this.run, this.ctx));
    if (events.length === 0) return;
    this.sound.play('hangout');
    this.show(events);
  }

  /** Into Battle with the pending fight, at this place. It comes back to this scene with the outcome. */
  fight(): void {
    const setup = fightSetup(this.run, ROYALE, { dark: this.hereDark, hasFight: (student) => !!ENEMIES[student] });
    if (!setup || this.store.leaving) return;
    this.sound.play('battle-start');
    const data: BattleData = { ...setup, returnTo: 'Royale' };
    this.leave('Battle', data);
  }

  /** After the results: they go into the game, and the next week starts at school. */
  finish(): void {
    if (!isOver(this.run) || this.store.leaving) return;
    const result = resultOf(this.run, ROYALE.tuning, this.state.gold);
    this.sound.play('window-advance');
    runInAction(() => {
      applyRoyaleResult(this.state, result, ROYALE.tuning);
      this.state.setRoyale(null);
      const { calendar } = this.state;
      // the next week's first slot, lost or not: a lost one plays itself out at school
      this.state.setTime(advance(calendar.time, []).time);
      this.state.setPlace(ON_MAP);
    });
    this.session.save();
    this.leave('School', { arrive: 'all' });
  }
  // #endregion

  /**
   * Plays out everything that happens without the player picking anything
   * (`nextStep`), until it's their move.
   */
  private async settle(): Promise<void> {
    if (this.settling) return;
    this.settling = true;
    this.store.setScreen('busy');
    try {
      for (let guard = 0; guard < 50 && !this.store.leaving; guard++) {
        const step = nextStep(this.run, this.progress);
        if (step === 'over' || step === 'wait') break;
        if (step === 'fight') {
          this.stage.showPlace(this.here, { dark: this.hereDark, onStage: this.onStage });
          break;
        }
        if (step === 'intro') await this.intro();
        else if (step === 'results') await this.tellResults();
        else if (step === 'arrive') await this.arrive();
        else if (step === 'after' || step === 'storylet') await this.playStorylet();
        else if (step === 'bell') await this.hearBell();
        else if (step === 'pick') this.pick();
      }
    } finally {
      this.settling = false;
      this.store.setScreen(isOver(this.run) ? 'results' : this.run.pending?.kind === 'fight' ? 'fight' : 'here');
      this.sync();
    }
  }

  /** Being brought in, in the black, before the first place lights up. */
  private async intro(): Promise<void> {
    await this.playStory(ROYALE.stories.intro);
    runInAction(() => introduce(this.run));
    this.session.save();
  }

  /** The run is over: what it came to, one thing to a line, the gold made as the gold pop-up. */
  private async tellResults(): Promise<void> {
    this.store.setLines([]);
    await this.playStory(ROYALE.stories.results);
    this.progress = { ...this.progress, resultsTold: true };
  }

  /** Arriving: the stage lights up on the place, then its line. */
  private async arrive(): Promise<void> {
    const place = this.here;
    await this.stage.arrive(place, this.hereDark);
    await this.playStory(ROYALE.stories.arrive);
    this.progress = { ...this.progress, arrivedAt: place };
  }

  /** The first time here: one of the place's storylets, at random (or none left). */
  private pick(): void {
    this.progress = { ...this.progress, pickedAt: this.here };
    const dealt = pickStorylet(this.run, this.ctx);
    if (dealt) runInAction(() => play(this.run, this.ctx, dealt));
    this.session.save();
  }

  /** A bell, on the stage as it is: a toll for each who fell, then what goes dark. */
  private async hearBell(): Promise<void> {
    await this.playStory(ROYALE.stories.bell);
    this.show(runInAction(() => dismissNotice(this.run)));
  }

  /** The pending storylet, on the place as it is, with its student; then what it asked for. */
  private async playStorylet(): Promise<void> {
    const { pending } = this.run;
    if (pending?.kind !== 'storylet') return;
    const def = ROYALE.storylets[storyletOf(pending.dealt).storylet];
    this.stage.setPortrait(pending.student && !pending.after && !def.enters ? pending.student : null);
    this.answer = undefined;
    const playsAfter = !pending.after || this.player.hasKnot(def.story, 'after');
    if (playsAfter) await this.playStory(def.story, { them: pending.student ?? '', knot: pending.after ? 'after' : undefined });
    const events = runInAction(() => finishStorylet(this.run, this.ctx, this.answer));
    this.answer = undefined;
    if (!this.run.pending) this.stage.setPortrait(null);
    this.show(events);
    if (!playsAfter) this.store.setLines([T.events.afterFight, ...this.store.lines]);
  }

  /** A story in the box, over the stage as it is; the place's look is put back after it (a story's end stops its ambience). */
  private async playStory(key: string, options: PlayOptions = {}): Promise<void> {
    this.store.setScreen('story');
    await this.player.play(key, options);
    this.store.setScreen('busy');
    this.stage.showPlace(this.here, { dark: this.hereDark });
  }

  /** Saves, and shows what happened: gold and loot on the stage, lines in the box. */
  private show(events: RunEvent[]): void {
    this.session.save();
    this.stage.showEvents(events, this.state.gold);
    // arriving says where the player is, and the bell has its own story; loot shows as rewards
    const told = events.filter((e) => e.kind !== 'moved' && e.kind !== 'bell');
    this.store.addLines(narrate(told, ROYALE, this.name, { loot: false }));
    this.sync();
  }

  /** Copies how the run looks (`royaleView`) to the store, for the views. */
  private sync(): void {
    this.store.setView(royaleView(this.run, this.ctx, { name: this.name, gold: this.state.gold, elo: this.state.elo }));
  }

  /** What the royale's ink reads and does (`royaleInk`), live from this scene. */
  private get inkHost(): RoyaleInkHost {
    return {
      run: () => this.run,
      ctx: () => this.ctx,
      notice: () => this.run.notices[0],
      hereDark: () => this.hereDark,
      name: this.name,
      onLoot: (id) => this.stage.showLoot(id),
      onFight: (answer) => {
        this.answer = answer;
      },
      result: () => (isOver(this.run) ? resultOf(this.run, ROYALE.tuning, this.state.gold) : null),
      onGold: () => {
        const result = resultOf(this.run, ROYALE.tuning, this.state.gold);
        this.rewards.showGoldChange(result.gold, this.state.gold);
      },
    };
  }

  private leave(scene: string, data: object): void {
    this.store.setLeaving(true);
    this.cameras.main.fadeOut(FADE_MS);
    this.time.delayedCall(FADE_MS, () => this.scene.start(scene, data));
  }
}
