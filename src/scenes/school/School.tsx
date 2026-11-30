import * as Phaser from 'phaser';
import * as React from 'react';
import { compareStructural, reaction } from 'mobx';
import ReactOverlay from '../../plugins/ReactOverlay';
import GameSession from '../../plugins/GameSession';
import type { FxSystem } from '../../fx/FxSystem';
import type { FxHandle } from '../../fx/FxHandle';
import { Stage } from '../../stage/Stage';
import { SCHOOL } from '../../data/school';
import { INTEL } from '../../data/school/intel';
import { advance, calendarAt } from '../../model/calendar';
import { seededRoll } from '../../model/random';
import { applyRoyale, stubRoyale } from '../../model/royaleStub';
import {
  applyEffects, finishScene, giveGift, openLocations, optionsAt, pickDayEvent, checkedPlace, readyAutoStar,
  sceneStory, scriptedEvent, studentLocations, usesSlot, type PlayedScene, type SchoolOption,
} from '../../model/school';
import { describeChange, studentName } from '../../model/schoolText';
import { stageFor, type SchoolStage } from '../../model/schoolStage';
import { StoryPlayer } from '../story/StoryPlayer';
import { SchoolStore, type MenuTab } from './schoolStore';
import type { Settings } from '../../state/saves';
import { SchoolView } from './SchoolView';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'School',
};

const FADE_MS = 500;
/** The song that loops while the player gets around school. Stories with their own `#music` pause it. */
const SCHOOL_MUSIC = 'night-market';
/** How long the lights take to change between places. */
const LIGHTING_FADE_MS = 500;

/**
 * The school week, on the same screen as stories: the stage on top shows
 * where the player is, the message box below shows what can be done
 * and what happened; the menu (status, stars, students, settings) opens from
 * a button in the stage's corner.
 *
 * Every slot starts in the player's room. Pick what to do there, or go
 * somewhere else first, see what changed, move on to the next
 * slot. Rules live in `model/school.ts`; this scene runs them against the
 * session's game state. Scenes (stars, events, activities with a story) play
 * right here through the `StoryPlayer`, over the place they happen.
 *
 * Events are checked when a new day starts, `auto` stars whenever the player
 * arrives at a slot. After Thursday afternoon comes Friday: a briefing on
 * what the player knows, then the royale. Until the royale exists,
 * `stubRoyale` makes up its results.
 */
export class School extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  session: GameSession;
  fx: FxSystem;
  store: SchoolStore;
  player: StoryPlayer;


  /** The school's song: paused while a story plays its own, resumed after. */
  private music?: Phaser.Sound.BaseSound;

  /** The place the stage is lit for ('' for none) and the light FX it started. */
  private lit: { place: string; fx: FxHandle[] } | null = null;

  constructor() {
    super(sceneConfig);
  }

  init(): void {
    this.store = new SchoolStore();
    this.lit = null;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.session.save());
  }

  create(): void {
    // a save may name a place that's gone, or closed since
    this.state.setPlace(checkedPlace(SCHOOL, this.state, this.state.calendar.place));
    this.player = new StoryPlayer(this, new Stage(this, this.fx));
    this.startMusic();
    // the stage follows the game and the store; a story holds it while it plays
    const stop = reaction(
      () => (this.store.stageHeld ? null : this.schoolStage),
      (stage) => stage && this.showStage(stage),
      { fireImmediately: true, equals: compareStructural },
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
    this.cameras.main.fadeIn(FADE_MS);
    this.reactOverlay.create(<SchoolView school={this} />, this);
    // a reload, or a new game: only scripted beats (the opening), so random events aren't rolled twice
    this.arrive(this.now.dayStart ? 'scripted' : 'none');
  }

  // #region Read by the view (observable through the game state)
  get state() {
    return this.session.state;
  }

  get now() {
    return calendarAt(this.state.calendar.time);
  }

  /** Where each student is this slot. */
  get where(): Record<string, string> {
    return studentLocations(SCHOOL.students, this.state.calendar.time, this.state.calendar.seed);
  }

  /** What the stage shows outside a story (`model/schoolStage.ts`). */
  get schoolStage(): SchoolStage {
    const { store } = this;
    return stageFor(SCHOOL, {
      place: this.place,
      menu: store.menu,
      selectedStudent: store.selectedStudent,
      withStudent: store.withStudent,
      inEvent: store.inEvent,
    });
  }

  /** Where the player is. */
  get place(): string {
    return this.state.calendar.place;
  }

  get openLocations(): string[] {
    return openLocations(SCHOOL, this.state);
  }

  studentsAt(location: string): string[] {
    const where = this.where;
    return Object.keys(where).filter((student) => where[student] === location);
  }

  options(location: string): SchoolOption[] {
    return optionsAt(SCHOOL, location, this.state, this.where);
  }

  optionName(option: SchoolOption | { kind: 'activity'; activity: string; student?: string }): string {
    if (option.kind === 'star') return `★ ${SCHOOL.stars[option.star].name}`;
    const activity = SCHOOL.activities[option.activity];
    return option.student ? `${activity.name} with ${studentName(option.student)}` : activity.name;
  }

  describe = (change: Parameters<typeof describeChange>[2]): string => describeChange(SCHOOL, INTEL, change);
  // #endregion

  // #region Called by the view
  /** Busy with something the player has to finish first: a story, a result, Friday. */
  private get busy(): boolean {
    return this.player.playing || !!this.store.result || !!this.store.friday;
  }

  /** Opens or closes the list of places to go. */
  choosePlace(open: boolean): void {
    if (this.busy) return;
    this.sound.play(open ? 'choice-select' : 'menu-exit');
    this.store.setChoosingPlace(open);
  }

  /** Goes to a place: the stage shows it, and the box what can be done there. Doesn't use the slot. */
  goTo(location: string): void {
    if (this.busy || !this.openLocations.includes(location)) return;
    this.sound.play('choice-select');
    this.state.setPlace(location);
    this.store.setChoosingPlace(false);
    this.store.setNotice(null);
  }

  hover(): void {
    this.sound.play('choice-hover');
  }

  pick(option: SchoolOption): void {
    if (this.busy) return;
    this.sound.play('choice-select');
    if (option.kind === 'star') {
      this.play({ kind: 'star', star: option.star });
      return;
    }
    const activity = SCHOOL.activities[option.activity];
    if (activity.free) {
      this.store.setNotice(applyEffects(this.state, activity.effects, option.student));
      return;
    }
    this.play({ kind: 'activity', activity: option.activity, student: option.student });
  }

  /** Gives the student from the slot's activity a gift; once per slot. */
  gift(item: string): void {
    const result = this.store.result;
    if (!result?.student || result.giftGiven) return;
    this.sound.play('choice-select');
    this.store.addResultChanges(giveGift(SCHOOL, this.state, result.student, item));
  }

  /**
   * Moves on from a result or Friday. After something that used the slot,
   * moves to the next slot that isn't lost, through Friday when the week ends.
   */
  continue(): void {
    this.sound.play('window-advance');
    const { result, friday } = this.store;
    this.store.setResult(null);
    this.store.setChoosingPlace(false);
    this.store.setNotice(null);
    this.store.setScene(null, false);

    if (friday?.stage === 'briefing') {
      this.runRoyale();
      return;
    }
    if (friday?.stage === 'results') {
      this.store.setFriday(null);
      this.arrive('all');
      return;
    }
    if (result && !result.usedSlot) {
      this.arrive('none');
      return;
    }

    const next = advance(this.state.calendar.time, this.state.calendar.lostSlots);
    if (next.royale) {
      this.store.setFriday({ stage: 'briefing' });
      return;
    }
    this.moveTo(next.time);
    this.arrive(calendarAt(next.time).dayStart ? 'all' : 'none');
  }

  /** Opens the menu on the tab it was last left on, or closes it. */
  toggleMenu(): void {
    this.openMenu(this.store.menu ? null : this.store.lastTab);
  }

  /** Opens the menu on a tab, or closes it with null. Not during a story. */
  openMenu(tab: MenuTab | null): void {
    if (this.player.playing || tab === this.store.menu) return;
    this.sound.play(tab ? 'choice-select' : 'menu-exit');
    this.store.setMenu(tab);
    // the students tab always opens with nobody picked, on an empty stage
    if (tab === 'students') this.store.selectStudent(null);
  }

  selectStudent(student: string): void {
    this.sound.play('choice-hover');
    this.store.selectStudent(student);
  }

  /** Saves (on shutdown) and fades out to the main menu. */
  quitToMenu(): void {
    if (this.player.playing || this.store.leaving) return;
    this.sound.play('menu-exit');
    this.cameras.main.fadeOut(FADE_MS);
    this.store.setLeaving(true);
    this.time.delayedCall(FADE_MS, () => this.scene.start('MainMenu'));
  }

  /** Changes and saves settings, and applies the FX ones to this scene straight away. */
  updateSettings(changes: Partial<Settings>): void {
    this.session.updateSettings(changes);
    this.fx.quality = this.session.settings.fxQuality;
    this.fx.reducedMotion = this.session.settings.reducedMotion;
    this.sound.play('choice-hover');
  }

  selectStar(star: string | null): void {
    this.sound.play('choice-hover');
    this.store.selectStar(star);
  }
  // #endregion

  // #region Music

  /** Loops the school's song for as long as the scene runs. A story's `#music` pauses it until the story ends. */
  private startMusic(): void {
    if (!this.cache.audio.exists(SCHOOL_MUSIC)) {
      console.warn(`[school] no song loaded with key: ${SCHOOL_MUSIC}`);
      return;
    }
    const music = this.sound.add(SCHOOL_MUSIC, { loop: true });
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
  // #endregion

  // #region The stage

  /** Puts `stage` on the Stage and lights it. Run by the reaction in `create`, whenever it changes. */
  private showStage(stage: SchoolStage): void {
    const { store } = this.player;
    store.setBackground(stage.background);
    store.setForeground(stage.foreground);
    store.setPortrait(stage.portrait ? { character: stage.portrait } : null);
    this.showLighting(stage.lighting);
  }

  /**
   * Lights the stage for a place (its mood and light FX), unless it's already
   * lit for it. No place, or a place without lighting, fades to `flat`.
   */
  private showLighting(location: string | null): void {
    const place = location ?? '';
    if (this.lit?.place === place) return;

    this.lit?.fx.forEach((handle) => handle.stop());
    const lighting = location ? SCHOOL.locations[location].lighting : undefined;
    this.fx.setMood(lighting?.mood ?? 'flat', { fade: LIGHTING_FADE_MS });
    this.lit = {
      place,
      fx: (lighting?.fx ?? []).map((id) => this.fx.play(id, { duration: 'infinite' })),
    };
  }
  // #endregion

  // #region Scenes

  /**
   * Plays a scene's story over the current place, then applies what it does.
   * Without a story, applies it straight away.
   */
  private async play(played: PlayedScene): Promise<void> {
    // a picked activity or star with a student puts them on the stage; events play on a blank one
    this.store.setScene(this.playedStudent(played) ?? null, played.kind === 'event');
    const storyKey = sceneStory(SCHOOL, played);
    if (storyKey) {
      if (this.store.menu) this.store.setMenu(null);
      this.store.setNotice(null);
      this.store.setStageHeld(true);
      await this.player.play(storyKey);
      // reset() stops every FX and fades to flat, the place's lights included; releasing the stage puts them back
      this.player.reset();
      if (this.music?.isPaused) this.music.resume();
      this.lit = null;
      this.store.setStageHeld(false);
    }
    this.finish(played);
  }

  /** Applies what a scene does and shows it. */
  private finish(played: PlayedScene): void {
    const changes = finishScene(SCHOOL, this.state, played);
    this.session.save();
    this.store.setResult({
      title: this.playedTitle(played),
      changes,
      student: this.playedStudent(played),
      giftGiven: false,
      usedSlot: usesSlot(SCHOOL, played),
    });
  }

  /**
   * What happens on arriving at a slot, before the player picks anything:
   * the day's event, else a ready `auto` star. `events` says which events can
   * happen: `all` when a day starts, `scripted` (only `always` events) after a
   * reload, `none` mid-day.
   */
  private arrive(events: 'all' | 'scripted' | 'none'): void {
    const { time, seed } = this.state.calendar;
    if (events !== 'none') {
      const rolls: [number, number] = [seededRoll(seed, 'event', time, 0), seededRoll(seed, 'event', time, 1)];
      const event = events === 'all' ? pickDayEvent(SCHOOL, this.state, rolls) : scriptedEvent(SCHOOL, this.state);
      if (event) {
        this.play({ kind: 'event', event });
        return;
      }
    }
    const star = readyAutoStar(SCHOOL, this.state);
    if (star) this.play({ kind: 'star', star });
  }

  /** Moves to a slot, and the player back to their room (every slot starts there), then saves. */
  private moveTo(time: number): void {
    this.state.setTime(time);
    this.state.setPlace(SCHOOL.home);
    this.session.save();
  }

  /** Friday: the stub royale's results go into the game, and the next week starts. */
  private runRoyale(): void {
    const { calendar } = this.state;
    const result = stubRoyale(Object.keys(SCHOOL.students), calendar.seed, this.now.week);
    applyRoyale(this.state, result);
    this.moveTo(advance(calendar.time, calendar.lostSlots).time);
    this.store.setFriday({ stage: 'results', result });
  }

  private playedTitle(played: PlayedScene): string {
    switch (played.kind) {
      case 'star':
        return SCHOOL.stars[played.star].name;
      case 'event':
        return SCHOOL.events[played.event].name;
      case 'activity':
        return this.optionName(played);
    }
  }

  /** Who can be given a gift afterwards: the student it was done with, not after events or `auto` stars. */
  private playedStudent(played: PlayedScene): string | undefined {
    if (played.kind === 'activity') return played.student;
    if (played.kind === 'star' && !SCHOOL.stars[played.star].auto) return SCHOOL.stars[played.star].student;
    return undefined;
  }
  // #endregion
}
