import * as Phaser from 'phaser';
import * as React from 'react';
import { SceneExit } from '../common/sceneExit';
import { runInAction } from 'mobx';
import ReactOverlay from '../../plugins/ReactOverlay';
import GameSession from '../../plugins/GameSession';
import type { FxSystem } from '../../fx/FxSystem';
import { Stage } from '../../stage/Stage';
import { ROYALE } from '../../data/royale';
import { ENEMIES } from '../../data/enemies';
import { characterName } from '../../data/characters';
import { ON_MAP } from '../../model/school';
import { advance } from '../../model/calendar';
import { startRun } from '../../model/royale/start';
import { AFTER_FIGHT, fightNews, newsOf, type News } from '../../model/royale/narrate';
import { applyRoyaleResult, resultOf } from '../../model/royale/results';
import { exitsFrom, placeDark, type Exit } from '../../model/royale/arena';
import { fightSetup, nextStep, startProgress, type Progress } from '../../model/royale/flow';
import { royaleView, type ExitView } from '../../model/royale/view';
import {
  available, canAct, dismissNotice, drinkPotion, finishStorylet, go, introduce, isOver, pickStorylet, play, resolveFight, storyletOf, type StoryAnswer,
} from '../../model/royale/run';
import type { Dealt, FightOutcome, RunContext, RunEvent, RunState } from '../../model/royale/types';
import type { BattleData } from '../battle/Battle';
import { StoryPlayer, type PlayOptions } from '../story/StoryPlayer';
import { Rewards } from '../ui/Rewards';
import { royaleInk, type RoyaleInkHost } from './royaleInk';
import { RoyaleStage } from './royaleStage';
import { RoyaleStore, type MenuTab } from './royaleStore';
import type { InkAnswer } from '../story/inkBindings';
import type { Settings } from '../../state/saves';
import { RoyaleView } from './RoyaleView';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Royale',
};

export type RoyaleData = { fight?: FightOutcome };


/**
 * Friday's royale on the Old Campus (`docs/features/003-royale-arena.md`), orchestrated,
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
  /** Leaving for another scene: the one fade everywhere. */
  exit: SceneExit;
  player: StoryPlayer;
  rewards: Rewards;

  private stage: RoyaleStage;
  /** Where the player has got to at their place (arrived, picked), outside the run. */
  private progress: Progress;
  /** A fight the playing storylet asked for (`start_fight` in ink), started when it ends. */
  private answer?: StoryAnswer;
  /** `settle` is running. */
  private settling = false;
  /** What happened that the box hasn't told yet (`royale-news`), told as soon as nothing else is playing. */
  private news: News[] = [];
  /** The answers the story in the box gave (`go_here()`): cleared as each one starts. */
  private answers = new Set<InkAnswer>();
  /** Counts the lines about picked places, so one cut short (another place picked) is told from the next. */
  private talks = 0;

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.exit = new SceneExit(this);
    this.store = new RoyaleStore(this.exit);
    this.settling = false;
    this.news = [];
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
    // "Go here" on a picked place's line
    this.player.onAnswer = (answer) => this.answers.add(answer);
    this.sync();
    this.reactOverlay.create(<RoyaleView royale={this} />, this);

    const fighting = this.run.pending?.kind === 'fight';
    const back = !!data?.fight && fighting;
    this.progress = startProgress(this.run, { fromFight: back });
    if (fighting) {
      // back from Battle, or a reload before a fight: the place, at once, with whoever it was
      this.stage.showPlace(this.here, { dark: this.hereDark, onStage: this.onStage });
      this.exit.fadeIn();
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

  /** Opens the menu on the tab it was last left on, or closes it. */
  toggleMenu(): void {
    this.openMenu(this.store.menu ? null : this.store.lastTab);
  }

  /** Opens the menu on a tab, or closes it with null. Only at the player's move. */
  openMenu(tab: MenuTab | null): void {
    if (!this.store.canPick || tab === this.store.menu) return;
    this.sound.play(tab ? 'choice-select' : 'menu-exit');
    this.store.setMenu(tab);
  }

  /** Leave: the menu opens on the Run tab, with the map and the ways out. */
  leavePlace(): void {
    if (!this.canAct) return;
    this.openMenu('run');
  }

  /**
   * On the map (or the Run tab's list): zooms to a place one passage away,
   * whose line asks "Go here?"; null goes back to the whole map. Another place
   * can be picked while one is asking: its line takes over.
   */
  pickPlace(place: string | null): void {
    const { screen, picked } = this.store;
    if (this.exit.leaving || !this.store.showingMap || place === picked) return;
    if (place !== null && !this.wayTo(place)) return;
    this.sound.play(place ? 'choice-select' : 'menu-exit');
    if (!place) {
      this.stopTalking();
      this.store.setPicked(null);
      if (screen === 'way') this.store.setScreen('here');
      return;
    }
    this.store.setPicked(place);
    this.store.setScreen('way');
    void this.askGoHere(place);
  }

  /** Goes through a passage, and arrives there (for the console: `royale.scene('Royale').go('<passage>')`). */
  go(passage: string): void {
    if (!this.canAct) return;
    this.travel(passage);
  }

  /** Changes and saves settings, and applies the FX ones to this scene straight away. */
  updateSettings(changes: Partial<Settings>): void {
    this.session.updateSettings(changes);
    this.fx.quality = this.session.settings.fxQuality;
    this.fx.reducedMotion = this.session.settings.reducedMotion;
    this.sound.play('choice-hover');
  }

  /** Saves (on shutdown) and fades out to the main menu; the run picks up where it was on Continue. */
  quitToMenu(): void {
    if (this.exit.leaving) return;
    this.sound.play('menu-exit');
    this.exit.to('MainMenu');
  }

  /** Plays one of the storylets left here. */
  play(dealt: Dealt): void {
    if (!this.canAct) return;
    if (!runInAction(() => play(this.run, this.ctx, dealt))) return;
    this.sound.play('choice-select');
    this.session.save();
    void this.settle();
  }

  /** Drinks a potion, from the menu's Bag tab: the menu closes and the box says so. */
  drinkPotion(): void {
    if (!this.canAct) return;
    const events = runInAction(() => drinkPotion(this.run, this.ctx));
    if (events.length === 0) return;
    this.sound.play('hangout');
    this.store.setMenu(null);
    this.show(events);
    void this.settle();
  }

  /** Into Battle with the pending fight, at this place. It comes back to this scene with the outcome. */
  fight(): void {
    const setup = fightSetup(this.run, ROYALE, { dark: this.hereDark, hasFight: (student) => !!ENEMIES[student] });
    if (!setup || this.exit.leaving) return;
    this.sound.play('battle-start');
    const data: BattleData = { ...setup, returnTo: 'Royale' };
    this.leave('Battle', data);
  }

  /** After the results: they go into the game, and the next week starts at school. */
  finish(): void {
    if (!isOver(this.run) || this.exit.leaving) return;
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
      for (let guard = 0; guard < 50 && !this.exit.leaving; guard++) {
        const step = nextStep(this.run, this.progress);
        // what happened is told before anything else, once the player is somewhere
        if (this.news.length > 0 && step !== 'intro' && step !== 'arrive') {
          await this.tellNews();
          continue;
        }
        if (step === 'over' || step === 'wait') break;
        if (step === 'fight') {
          await this.facefight();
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
      this.store.setScreen(this.exit.leaving ? 'busy' : isOver(this.run) ? 'results' : 'here');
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
    if (!playsAfter) this.news.unshift(AFTER_FIGHT);
  }

  /** A story in the box, over the stage as it is; the place's look is put back after it (a story's end stops its ambience). */
  private async playStory(key: string, options: PlayOptions = {}): Promise<void> {
    this.store.setScreen('story');
    await this.player.play(key, options);
    this.store.setScreen('busy');
    this.stage.showPlace(this.here, { dark: this.hereDark });
  }

  /** Saves, and shows what happened: gold and loot on the stage at once; the news waits to be told (`settle`). */
  private show(events: RunEvent[]): void {
    this.session.save();
    this.stage.showEvents(events, this.state.gold);
    this.news.push(...newsOf(events));
    this.sync();
  }

  /** Tells what happened, one knot of the news story each. */
  private async tellNews(): Promise<void> {
    for (let news = this.news.shift(); news; news = this.news.shift()) {
      await this.playStory(ROYALE.stories.news, { knot: news.knot, them: news.them ?? '' });
    }
  }

  /** A fight waiting: whoever it is on the stage, the line that says who (ending on "Fight"), then into Battle. */
  private async facefight(): Promise<void> {
    this.stage.showPlace(this.here, { dark: this.hereDark, onStage: this.onStage });
    const news = fightNews(this.run, ROYALE);
    if (news) await this.playStory(ROYALE.stories.news, { knot: news.knot, them: news.them ?? '' });
    this.fight();
  }

  /** Through a passage: the menu closes, and the player arrives there. */
  private travel(passage: string): void {
    const events = runInAction(() => go(this.run, this.ctx, passage));
    if (events.length === 0) return;
    this.sound.play('window-advance');
    this.store.setMenu(null);
    this.store.setPicked(null);
    this.show(events);
    void this.settle();
  }

  /** The way to a place one passage away, if there is one. */
  private wayTo(place: string): ExitView | undefined {
    return this.store.view?.run.exits.find((exit) => exit.id === place);
  }

  /** Plays a picked place's line; "Go here" goes there, anything else backs out to the whole map. */
  private async askGoHere(place: string): Promise<void> {
    this.stopTalking();
    const talk = this.talks;
    const answers = new Set<InkAnswer>();
    this.answers = answers;
    await this.player.play(ROYALE.stories.way);
    if (talk !== this.talks) return;
    const way = this.wayTo(place);
    this.store.setPicked(null);
    this.store.setScreen('here');
    if (answers.has('go_here') && way) this.travel(way.passage);
  }

  /** Cuts short the picked place's line, if one is playing (`askGoHere` then does nothing). */
  private stopTalking(): void {
    this.talks++;
    if (this.store.screen === 'way') this.player.stop();
  }

  /** Copies how the run looks (`royaleView`) to the store, for the views. */
  private sync(): void {
    this.store.setView(royaleView(this.run, this.ctx, { name: this.name }));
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
      way: () => (this.store.picked ? this.wayTo(this.store.picked) ?? null : null),
      onGold: () => {
        const result = resultOf(this.run, ROYALE.tuning, this.state.gold);
        this.rewards.showGoldChange(result.gold, this.state.gold);
      },
    };
  }

  private leave(scene: string, data: object): void {
    this.exit.to(scene, data);
  }
}
