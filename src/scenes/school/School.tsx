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
import { SCHOOL_TEXT } from '../../data/school/text';
import { advance, calendarAt } from '../../model/calendar';
import { seededRoll } from '../../model/random';
import {
  applyEffects, finishScene, giveGift, meetingFor, sceneMusic, openLocations, optionsAt, pickDayEvent, pickHangout, checkedPlace, readyAutoStar,
  sceneStory, scriptedEvent, studentsAt, usesSlot, type PlayedScene, type SchoolOption,
} from '../../model/school';
import { beatsFor, narrateChange, studentName } from '../../model/schoolText';
import { stageFor, type SchoolStage } from '../../model/schoolStage';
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
 * where the player is, the message box below shows what can be done
 * and what happened; the menu (status, stars, students, settings) opens from
 * a button in the stage's corner.
 *
 * Where the flow is lives in one value, `store.screen` (here, places,
 * meeting, scene, beats, Friday); each step below moves it to the next.
 * Rewards show through `Rewards`.
 *
 * Every slot starts in the player's room. Pick what to do there, or go
 * somewhere else first, see what changed, move on to the next
 * slot. Each student is always at one place. Going up to one shows their
 * greeting and whether the bond will deepen; then it plays their ready star,
 * else one of their hangouts, else a line. Rules live in `model/school.ts`; this scene runs them against the
 * session's game state. Scenes (stars, events, activities with a story) play
 * through the `StoryPlayer`: the place fades to black, the scene's song starts
 * (`sceneMusic`), and the story opens itself out of the black and ends in it
 * (the scene convention in AUTHORING.md); then the place fades back in.
 *
 * Events are checked when a new day starts, `auto` stars whenever the player
 * arrives at a slot. After Thursday afternoon comes Friday: a briefing on
 * what the player knows, then the royale, its own scene (`Royale`), which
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
    this.startMusic();
    // the stage follows the game and the store; a story owns it while it plays
    const stop = reaction(
      () => (this.store.inStory ? null : this.schoolStage),
      (stage) => stage && this.showStage(stage),
      { fireImmediately: true, equals: compareStructural },
    );
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stop);
    // start in black: if a scene plays straight away (the opening), it opens from there
    void this.player.fade('out', 0);
    this.reactOverlay.create(<SchoolView school={this} />, this);
    // a reload, or a new game: only scripted beats (the opening), so random events aren't rolled twice
    this.arrive(data?.arrive ?? (this.now.dayStart ? 'scripted' : 'none'));
    if (!this.store.inStory) void this.player.fade('in', FADE_MS);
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

  /** A change as the box says it: its line, or a stock one, never its numbers. */
  narrate = (change: Parameters<typeof narrateChange>[2]): string => narrateChange(SCHOOL, INTEL, change);
  // #endregion

  // #region Called by the view

  /** Opens or closes the list of places to go. */
  choosePlace(open: boolean): void {
    if (this.store.busy) return;
    this.sound.play(open ? 'choice-select' : 'menu-exit');
    this.store.setScreen(open ? { kind: 'places' } : { kind: 'here' });
  }

  /** Goes to a place: the stage shows it, and the box what can be done there. Doesn't use the slot. */
  goTo(location: string): void {
    if (this.store.busy || !this.openLocations.includes(location)) return;
    this.sound.play('choice-select');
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
      // the student comes on stage and greets the player; `meet` goes on from there
      this.store.setScreen({ kind: 'meeting', meeting: meetingFor(SCHOOL, option.student, this.state) });
      return;
    }
    const activity = SCHOOL.activities[option.activity];
    if (activity.free) {
      // buying something: the gold pop-up shows what it cost
      const changes = applyEffects(this.state, activity.effects ?? []);
      this.store.setScreen({ kind: 'here', notice: changes });
      this.rewards.showChanges(changes, this.state.gold);
      return;
    }
    this.play({ kind: 'activity', activity: option.activity });
  }

  /**
   * Goes on from a meeting: plays the star or a hangout. With `go` false, or
   * if the student refused, goes back to the place without using the slot.
   */
  meet(go = true): void {
    const { screen } = this.store;
    if (screen.kind !== 'meeting') return;
    const { meeting } = screen;
    if (!go || meeting.refused) {
      this.sound.play('menu-exit');
      this.store.setScreen({ kind: 'here' });
      return;
    }
    this.sound.play('window-advance');
    // the save's seed, so a reload picks the same hangout
    const { seed, time } = this.state.calendar;
    this.play(pickHangout(SCHOOL, meeting.student, this.state, seededRoll(seed, 'hangout', meeting.student, time)));
  }

  /** Gives the student from the slot's hangout or star a gift, on the last beat; once per slot. */
  gift(item: string): void {
    const { screen } = this.store;
    if (screen.kind !== 'beats') return;
    const { beats } = screen;
    if (!beats.student || beats.giftGiven) return;
    this.sound.play('choice-select');
    const changes = giveGift(SCHOOL, this.state, beats.student, item);
    this.store.addGiftBeats(beatsFor(SCHOOL, INTEL, changes, this.state.gold));
    this.showBeat();
  }

  /** Shows the next beat, or moves on after the last. */
  nextBeat(): void {
    const { screen } = this.store;
    if (screen.kind !== 'beats') return;
    const { beats } = screen;
    this.sound.play('window-advance');
    if (beats.index < beats.list.length - 1) {
      this.store.nextBeat();
      this.showBeat();
      return;
    }
    this.endScene(beats.usedSlot);
  }

  /** Moves on from Friday's briefing: the royale starts, saved, and its scene takes over. */
  continue(): void {
    const { screen } = this.store;
    if (screen.kind !== 'friday' || this.store.leaving) return;
    this.sound.play('window-advance');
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
    if (this.store.inStory || tab === this.store.menu) return;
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

  /** Loops the school's song for as long as the scene runs. Scenes pause it (`pauseMusic`) until they end. */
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

  /**
   * Pauses the school's song for a scene, in the black, as the scene's song starts.
   * A cut, not a fade: tweening a WebAudio sound's volume leaves it stuck partway.
   */
  private pauseMusic(): void {
    if (this.music?.isPlaying) this.music.pause();
  }

  /** Picks the school's song back up after a scene. */
  private resumeMusic(): void {
    if (this.music?.isPaused) this.music.resume();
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
   * Plays a scene's story, then applies what it does. The place fades to
   * black and the stage is cleared; the scene's song starts in the black and
   * the story builds its own stage from there. Scenes end in black (one that
   * doesn't is taken there), and the place fades back in for what the scene
   * did. Without a story, applies it straight away, with no fade.
   */
  private async play(played: PlayedScene): Promise<void> {
    const storyKey = sceneStory(SCHOOL, played);
    if (!storyKey) {
      this.finish(played);
      return;
    }
    if (this.store.menu) this.store.setMenu(null);
    // the reaction leaves the stage to the story from here; the place stays up while it fades
    this.store.setScreen({ kind: 'scene', student: this.playedStudent(played), event: played.kind === 'event' });
    await this.player.fade('out', SCENE_FADE_MS);
    this.pauseMusic();
    this.clearStage();
    await this.player.play(storyKey, { music: sceneMusic(SCHOOL, played) });
    await this.player.fade('out', SCENE_FADE_MS);
    // reset() stops the story's FX and sounds and goes flat; the next screen puts the place back
    this.player.reset();
    this.resumeMusic();
    this.finish(played);
    void this.player.fade('in', SCENE_FADE_MS);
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

  /** Applies what a scene does and shows it, one beat at a time. */
  private finish(played: PlayedScene): void {
    const changes = finishScene(SCHOOL, this.state, played);
    this.session.save();
    // the plain hangout has no story, only the student's line, which comes with its bond
    const lead = played.kind === 'hangout' && !played.hangout ? SCHOOL.students[played.student].hangout : undefined;
    const list = beatsFor(SCHOOL, INTEL, changes, this.state.gold, lead);
    const usedSlot = usesSlot(SCHOOL, played);
    const student = this.playedStudent(played);
    // nothing to show or give: straight on
    if (list.length === 0 && !(student && Object.keys(this.state.inventory).length > 0)) {
      this.endScene(usedSlot);
      return;
    }
    if (list.length === 0) list.push({ text: SCHOOL_TEXT.changes.nothing });
    this.store.setScreen({ kind: 'beats', beats: { list, index: 0, student, giftGiven: false, usedSlot, event: played.kind === 'event' } });
    this.showBeat();
  }

  /** Plays the reward of the beat showing, if it has one. */
  private showBeat(): void {
    const { screen } = this.store;
    if (screen.kind !== 'beats') return;
    const reward = screen.beats.list[screen.beats.index]?.reward;
    // a beat's banner replaces any still showing: the player has tapped on
    if (reward) this.rewards.show(reward, { now: true, onStage: this.store.withStudent });
  }

  /**
   * After a scene and its beats: back to the place. If it used the slot, on
   * to the next slot that isn't lost, through Friday when the week ends.
   */
  private endScene(usedSlot: boolean): void {
    this.store.setScreen({ kind: 'here' });
    if (!usedSlot) {
      this.arrive('none');
      return;
    }
    const next = advance(this.state.calendar.time, this.state.calendar.lostSlots);
    if (next.royale) {
      this.store.setScreen({ kind: 'friday', friday: { stage: 'briefing' } });
      return;
    }
    this.moveTo(next.time);
    this.arrive(calendarAt(next.time).dayStart ? 'all' : 'none');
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

  /** Who can be given a gift afterwards: the student hung out with, not after events or `auto` stars. */
  private playedStudent(played: PlayedScene): string | undefined {
    if (played.kind === 'hangout') return played.student;
    if (played.kind === 'star' && !SCHOOL.stars[played.star].auto) return SCHOOL.stars[played.star].student;
    return undefined;
  }
  // #endregion
}
