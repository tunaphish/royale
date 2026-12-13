import * as Phaser from 'phaser';
import * as React from 'react';
import { compareStructural, reaction } from 'mobx';
import ReactOverlay from '../../plugins/ReactOverlay';
import GameSession from '../../plugins/GameSession';
import type { FxSystem } from '../../fx/FxSystem';
import type { FxHandle } from '../../fx/FxHandle';
import { Stage } from '../../stage/Stage';
import { SCHOOL } from '../../data/school';
import { SCHOOL_TEXT } from '../../data/school/text';
import { advance, calendarAt, daysUntilRoyale, DAY_NAMES } from '../../model/calendar';
import { seededRoll } from '../../model/random';
import {
  finishScene, sceneMusic, openLocations, optionsAt, pickDayEvent, pickHangout, checkedPlace, starEvent,
  ON_MAP, sceneOf, sceneStudent, scriptedEvent, studentsAt, type PlayedScene, type SchoolOption,
} from '../../model/school';
import { studentName } from '../../model/schoolText';
import { stageFor, type SchoolStage } from '../../model/schoolStage';
import type { InkAnswer } from '../story/inkBindings';
import { StoryPlayer } from '../story/StoryPlayer';
import { Rewards } from './Rewards';
import { SchoolStore, type MenuTab } from './schoolStore';
import type { Settings } from '../../state/saves';
import { SchoolView } from './SchoolView';
import { startRun } from '../../model/royale/start';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'School',
};

/** `arrive: 'all'` when coming back from the royale: a new day starts, and its events can happen. */
export type SchoolData = { arrive?: 'all' };

const FADE_MS = 500;
/** How long it takes to go to black before a scene, and to come back from it to the place after. */
const SCENE_FADE_MS = 800;
/** The song that loops while the player gets around school. Scenes with a story pause it. */
const SCHOOL_MUSIC = 'night-market';
/** How long the lights take to change between places. */
const LIGHTING_FADE_MS = 500;

/**
 * The school week, on the same screen as stories: the stage on top shows
 * where the player is, the message box below shows what can be done there;
 * the menu (status, bag, intel, stars, students, settings) opens from
 * a button in the stage's corner.
 *
 * Where the flow is lives in one value, `store.screen` (day, here, places,
 * meeting, scene, Friday); each step below moves it to the next.
 * Rewards show through `Rewards`.
 *
 * Every slot starts on the campus map. Pick a place (its description story
 * asks "Go here?"), then what to do there. Each student is always at one
 * place. Going up to one plays their greeting story, which asks "Hang out?";
 * then it plays the hangout that lights their ready star, else one of their
 * hangouts. Everything said in the box is a story. Rules live in
 * `model/school.ts`; this scene runs them against the session's game state.
 * Scenes (hangouts, activities, events) play
 * through the `StoryPlayer`: the place fades to black, the scene's song starts
 * (`sceneMusic`), and the story opens itself out of the black and ends in it
 * (the scene convention in AUTHORING.md), giving its rewards as it goes;
 * then the next day's card, or the place, fades back in. Nothing is shown
 * after a scene: what it did, it said.
 *
 * A new day opens on a card ("Six days until the royale"); its events are
 * checked as the player moves on from it, and events that light a star after
 * every scene. After Thursday comes Friday: the briefing story on what the
 * player knows, then the royale, its own scene (`Royale`), which
 * comes back here on Saturday. While a royale is in progress, starting this
 * scene goes straight back to it.
 */
export class School extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  session: GameSession;
  fx: FxSystem;
  store: SchoolStore;
  player: StoryPlayer;
  rewards: Rewards;

  /** The school's song: paused while a story plays its own, resumed after. */
  private music?: Phaser.Sound.BaseSound;

  /** The answers the story in the box gave (`hang_out()`, `go_here()`): cleared as each one starts. */
  private answers = new Set<InkAnswer>();
  /** Counts the stories the box plays outside scenes, so one cut short (the map moving on) is told from the next. */
  private talks = 0;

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

  create(data?: SchoolData): void {
    // a royale in progress (a reload, Continue): back to it
    if (this.state.royale) {
      this.scene.start('Royale');
      return;
    }
    // a save may name a place that's gone, or closed since
    this.state.setPlace(checkedPlace(SCHOOL, this.state, this.state.calendar.place));
    this.player = new StoryPlayer(this, new Stage(this, this.fx));
    this.rewards = new Rewards(this, this.player.stage);
    // rewards a story gives in ink show as the line after them starts
    this.player.onRewards = (changes) => this.rewards.showChanges(changes, this.state.gold, { onStage: this.store.withStudent });
    // a star scene shows its rank-up in ink, with `rank_up(student)`
    this.player.onRankUp = (student) => this.rewards.show({ kind: 'star', student }, { now: true });
    // "Hang out" and "Go here" in a greeting or a place's description
    this.player.onAnswer = (answer) => this.answers.add(answer);
    this.startMusic();
    // the stage follows the game and the store; a story owns it while it plays
    const stop = reaction(
      () => (this.store.inStory ? null : this.schoolStage),
      (stage) => stage && this.showStage(stage),
      { fireImmediately: true, equals: compareStructural },
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
    // start in black: the day's card, or a scene (the opening), plays from there
    void this.player.fade('out', 0);
    this.reactOverlay.create(<SchoolView school={this} />, this);
    // a reload, or a new game: only scripted beats (the opening), so random events aren't rolled twice
    void this.startSlot(data?.arrive ?? (this.now.dayStart ? 'scripted' : 'none'));
  }

  // #region Read by the view (observable through the game state)
  get state() {
    return this.session.state;
  }

  get now() {
    return calendarAt(this.state.calendar.time);
  }

  /** What the stage shows outside a story (`model/schoolStage.ts`). */
  get schoolStage(): SchoolStage {
    const { store } = this;
    const { screen } = store;
    return stageFor(SCHOOL, {
      place: this.place,
      menu: store.menu,
      selectedStudent: store.selectedStudent,
      withStudent: store.withStudent,
      inEvent: store.inEvent,
      onMap: screen.kind === 'map' || screen.kind === 'card',
    });
  }

  /** Where the player is. */
  get place(): string {
    return this.state.calendar.place;
  }

  get openLocations(): string[] {
    return openLocations(SCHOOL, this.state);
  }

  /** The students at a location this slot. */
  studentsAt(location: string): string[] {
    return studentsAt(SCHOOL, location, this.state);
  }

  options(location: string): SchoolOption[] {
    return optionsAt(SCHOOL, location, this.state);
  }

  optionName(option: SchoolOption): string {
    if (option.kind === 'hangout') return SCHOOL_TEXT.place.hangOut(studentName(option.student));
    return SCHOOL.activities[option.activity].name;
  }

  // #endregion

  // #region Called by the view

  /** Leaves the place for the campus map. Free: going somewhere doesn't use the slot. */
  toMap(): void {
    if (this.store.busy) return;
    this.sound.play('menu-exit');
    this.state.setPlace(ON_MAP);
    this.store.setScreen({ kind: 'map' });
  }

  /**
   * On the map: moves it to a place, whose description story asks "Go
   * here?"; null goes back to the whole map. Another place can be picked
   * while one is asking: its story takes over.
   */
  pickPlace(location: string | null): void {
    const { screen } = this.store;
    if (screen.kind !== 'map' || this.store.menu || location === screen.picked) return;
    if (location !== null && !this.openLocations.includes(location)) return;
    this.sound.play(location ? 'choice-select' : 'menu-exit');
    if (!location) {
      this.stopTalking();
      this.store.setScreen({ kind: 'map' });
      return;
    }
    this.store.setScreen({ kind: 'map', picked: location });
    void this.askGoHere(location);
  }

  /** Plays a place's description story; "Go here" goes there, anything else backs out to the whole map. */
  private async askGoHere(location: string): Promise<void> {
    const answers = await this.talk(SCHOOL.locations[location].description!);
    if (!answers) return;
    if (!answers.has('go_here')) {
      this.store.setScreen({ kind: 'map' });
      return;
    }
    this.state.setPlace(location);
    this.store.setScreen({ kind: 'here' });
  }

  hover(): void {
    this.sound.play('choice-hover');
  }

  pick(option: SchoolOption): void {
    if (this.store.busy) return;
    this.sound.play('choice-select');
    if (option.kind === 'hangout') {
      void this.meet(option.student);
      return;
    }
    const played: PlayedScene = { kind: 'activity', activity: option.activity };
    // a free activity (the shop) plays its scene, then the player is back at the place, same slot
    if (SCHOOL.activities[option.activity].free) void this.play(played).then(() => this.giveControl());
    else void this.act(played);
  }

  /**
   * Goes up to a student: they come on stage, and their greeting story plays.
   * "Hang out" plays the hangout that lights their ready star, or another of
   * theirs; anything else (or a refusal) goes back to the place without using the slot.
   */
  private async meet(student: string): Promise<void> {
    this.store.setScreen({ kind: 'meeting', student });
    const answers = await this.talk(SCHOOL.students[student].greeting);
    if (!answers) return;
    // the save's seed, so a reload picks the same hangout
    const { seed, time } = this.state.calendar;
    const hangout = answers.has('hang_out') ? pickHangout(SCHOOL, student, this.state, seededRoll(seed, 'hangout', student, time)) : undefined;
    if (hangout) await this.act(hangout);
    else this.store.setScreen({ kind: 'here' });
  }

  /**
   * Plays a story in the message box over the stage as it is: a greeting, a
   * place's description, the briefing. Resolves with the answers it gave, or
   * null if another cut it short (`stopTalking`).
   */
  private async talk(storyKey: string): Promise<ReadonlySet<InkAnswer> | null> {
    this.stopTalking();
    const talk = this.talks;
    const answers = new Set<InkAnswer>();
    this.answers = answers;
    await this.player.play(storyKey);
    return talk === this.talks ? answers : null;
  }

  /** Cuts short the story in the box, if one is playing (`talk` resolves with null). */
  private stopTalking(): void {
    this.talks++;
    this.player.stop();
  }

  /** After Friday's briefing: the royale starts, saved, and its scene takes over. */
  private toRoyale(): void {
    if (this.store.leaving) return;
    this.state.setRoyale(startRun(this.state));
    this.session.save();
    this.cameras.main.fadeOut(FADE_MS);
    this.store.setLeaving(true);
    this.time.delayedCall(FADE_MS, () => this.scene.start('Royale'));
  }

  /** Opens the menu on the tab it was last left on, or closes it. */
  toggleMenu(): void {
    this.openMenu(this.store.menu ? null : this.store.lastTab);
  }

  /** Opens the menu on a tab, or closes it with null. Not during a story. */
  openMenu(tab: MenuTab | null): void {
    if (this.store.menuLocked || tab === this.store.menu) return;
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
    if (this.store.inStory || this.store.leaving) return;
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

  /** Loops the school's song while the player has control. Cards and scenes pause it (`pauseMusic`). */
  private startMusic(): void {
    if (!this.cache.audio.exists(SCHOOL_MUSIC)) {
      console.warn(`[school] no song loaded with key: ${SCHOOL_MUSIC}`);
      return;
    }
    // it starts when the player first gets control (`giveControl`), after the opening card or scene
    const music = this.sound.add(SCHOOL_MUSIC, { loop: true });
    this.music = music;
    this.player.onSong = () => {
      if (music.isPlaying) music.pause();
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      music.stop();
      music.destroy();
      this.music = undefined;
    });
  }

  /**
   * Pauses the school's song for a card or a scene, in the black.
   * A cut, not a fade: tweening a WebAudio sound's volume leaves it stuck partway.
   */
  private pauseMusic(): void {
    if (this.music?.isPlaying) this.music.pause();
  }

  /** Starts the school's song, or picks it back up, as the player gets control. */
  private resumeMusic(): void {
    if (this.music?.isPaused) this.music.resume();
    else if (this.music && !this.music.isPlaying) this.music.play();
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
   * Starts a slot: the day's card if a day starts (`events` isn't `none`),
   * then whatever happens before the player gets to act (the day's event, a
   * event that lights a ready star), one after another, and one card after them all; then
   * the player's turn.
   * `events` says which events can happen: `all` when a day starts,
   * `scripted` (only `always` events) after a reload, `none` mid-day.
   */
  private async startSlot(events: 'all' | 'scripted' | 'none'): Promise<void> {
    if (events !== 'none') {
      const { day } = this.now;
      await this.showCard({ title: DAY_NAMES[day], text: SCHOOL_TEXT.day.untilRoyale(daysUntilRoyale(this.state.calendar.time)) });
    }
    // a lost slot plays itself out: its story, then on to the next, with nothing else happening
    if (this.state.calendar.lostSlots.includes(this.state.calendar.time)) {
      await this.playLost();
      await this.nextSlot();
      return;
    }
    let check = events;
    let happened = false;
    for (let next = this.happening(check); next; next = this.happening(check)) {
      check = 'none';
      happened = true;
      await this.play(next);
    }
    if (happened) await this.showCard({ text: SCHOOL_TEXT.card.later });
    this.giveControl();
  }

  /** What happens next on its own: the day's event (per `events`), else an event that lights a ready star. */
  private happening(events: 'all' | 'scripted' | 'none'): PlayedScene | undefined {
    const { time, seed } = this.state.calendar;
    if (events !== 'none') {
      const rolls: [number, number] = [seededRoll(seed, 'event', time, 0), seededRoll(seed, 'event', time, 1)];
      const event = events === 'all' ? pickDayEvent(SCHOOL, this.state, rolls) : scriptedEvent(SCHOOL, this.state);
      if (event) return { kind: 'event', event };
    }
    const star = starEvent(SCHOOL, this.state);
    return star ? { kind: 'event', event: star } : undefined;
  }

  /**
   * A transition card over the whole screen, in the black, the same as
   * `#card` (`StoryPlayer.showCard`): it plays the card sound and fades in,
   * holds, and fades out by itself. The school's song is off while it plays.
   */
  private async showCard(card: { title?: string; text: string }): Promise<void> {
    this.pauseMusic();
    await this.player.fade('out', 0);
    this.store.setScreen({ kind: 'card' });
    await this.player.showCard(card);
  }

  /** Hands the slot to the player: the map (or the place, after a reload there), the school's song, the stage fading in. */
  private giveControl(): void {
    const atPlace = this.place !== ON_MAP && this.openLocations.includes(this.place);
    this.store.setScreen(atPlace ? { kind: 'here' } : { kind: 'map' });
    this.resumeMusic();
    void this.player.fade('in', FADE_MS);
  }

  /** The player's action for the slot (an activity or a hangout): it plays, then the next slot starts. */
  private async act(played: PlayedScene): Promise<void> {
    await this.play(played);
    await this.nextSlot();
  }

  /**
   * Plays a scene's story, then applies what it does, silently: the story
   * said what happened and gave its rewards. The place fades to black and the
   * stage is cleared; the scene's song starts in the black and the story
   * builds its own stage from there (`#place`). It ends in black (a story
   * that doesn't is taken there). A star lit with a student shows its
   * rank-up during its scene, from ink (`rank_up`); the star lights after it.
   */
  private async play(played: PlayedScene): Promise<void> {
    if (this.store.menu) this.store.setMenu(null);
    // the reaction leaves the stage to the story from here; the place stays up while it fades
    this.store.setScreen({ kind: 'scene', student: sceneStudent(SCHOOL, played), event: played.kind === 'event' });
    await this.player.fade('out', SCENE_FADE_MS);
    this.pauseMusic();
    this.clearStage();
    await this.player.play(sceneOf(SCHOOL, played).scene, { music: sceneMusic(SCHOOL, played) });
    await this.player.fade('out', SCENE_FADE_MS);
    // reset() stops the story's FX and sounds and goes flat; the next screen sets the stage
    this.player.reset();
    finishScene(SCHOOL, this.state, played);
    this.session.save();
  }

  /**
   * A lost slot (an injury, a detention): the story for why it was lost
   * (`SchoolData.lostDays`), from `again` if the slot before was lost the same
   * way. It opens from black and ends in black, like a scene.
   */
  private async playLost(): Promise<void> {
    const { time, lostSlots, lostWhy } = this.state.calendar;
    const why = lostWhy[time] ?? 'away';
    const story = SCHOOL.lostDays[why] ?? SCHOOL.lostDays.away;
    const again = lostSlots.includes(time - 1) && (lostWhy[time - 1] ?? 'away') === why;
    this.store.setScreen({ kind: 'scene', event: true });
    this.pauseMusic();
    this.clearStage();
    await this.player.play(story, { knot: again ? 'again' : undefined });
    await this.player.fade('out', SCENE_FADE_MS);
    this.player.reset();
    this.session.save();
  }

  /** The next slot, lost or not (a lost one plays itself out), or Friday's briefing when the week is over. */
  private async nextSlot(): Promise<void> {
    const next = advance(this.state.calendar.time, []);
    if (next.royale) {
      this.store.setScreen({ kind: 'friday', friday: { stage: 'briefing' } });
      this.resumeMusic();
      void this.player.fade('in', FADE_MS);
      await this.talk(SCHOOL.briefing);
      this.toRoyale();
      return;
    }
    this.moveTo(next.time);
    await this.startSlot(calendarAt(next.time).dayStart ? 'all' : 'none');
  }

  /** Empties the stage, in the black before a scene: no place, nobody on it, no lights. */
  private clearStage(): void {
    const { store } = this.player;
    store.setBackground(null);
    store.setForeground(null);
    store.setPortrait(null);
    this.lit?.fx.forEach((handle) => handle.stop({ immediate: true }));
    this.lit = null;
    this.fx.setMood('flat', { fade: 0 });
  }

  /** Moves to a slot, and the player back to the map (every slot starts there), then saves. */
  private moveTo(time: number): void {
    this.state.setTime(time);
    this.state.setPlace(ON_MAP);
    this.session.save();
  }

  /** Waits on the scene's clock, so it stops with the scene. */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => this.time.delayedCall(ms, resolve));
  }

  // #endregion
}
