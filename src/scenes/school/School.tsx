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
  applyEffects, finishScene, giveGift, meetingFor, openLocations, optionsAt, pickDayEvent, pickHangout, checkedPlace, readyAutoStar,
  sceneStory, scriptedEvent, studentsAt, usesSlot, type PlayedScene, type SchoolOption,
} from '../../model/school';
import { beatsFor, bannerText, narrateChange, rewardsOf, studentName, type Reward } from '../../model/schoolText';
import { CHARACTER_PARTS } from '../../model/storyTags';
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
/** The sound every reward plays, for now. */
const REWARD_SOUND = 'hangout';
/** How long a stat banner and the gold pop-up stay up. */
const BANNER_MS = 1600;
const GOLD_POP_MS = 1800;
/** Where reward notes start on a character, down from the top of their art (between `face` and `chest`). */
const NOTE_POINT = (CHARACTER_PARTS.face + CHARACTER_PARTS.chest) / 2;

/**
 * The school week, on the same screen as stories: the stage on top shows
 * where the player is, the message box below shows what can be done
 * and what happened; the menu (status, stars, students, settings) opens from
 * a button in the stage's corner.
 *
 * Every slot starts in the player's room. Pick what to do there, or go
 * somewhere else first, see what changed, move on to the next
 * slot. Each student is always at one place. Going up to one shows their
 * greeting and whether the bond will deepen; then it plays their ready star,
 * else one of their hangouts, else a line. Rules live in `model/school.ts`; this scene runs them against the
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
    this.player.onRewards = (changes) => this.showRewardsOf(changes);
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
    if (option.kind === 'hangout') return `Hang out with ${studentName(option.student)}`;
    return SCHOOL.activities[option.activity].name;
  }

  /** A change as the box says it: its line, or a stock one, never its numbers. */
  narrate = (change: Parameters<typeof narrateChange>[2]): string => narrateChange(SCHOOL, INTEL, change);
  // #endregion

  // #region Called by the view
  /** Busy with something the player has to finish first: a story, a result, Friday. */
  private get busy(): boolean {
    return this.player.playing || !!this.store.meeting || !!this.store.beats || !!this.store.friday;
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
    if (option.kind === 'hangout') {
      // the student comes on stage and greets the player; `meet` goes on from there
      this.sound.play('choice-select');
      this.store.setNotice(null);
      this.store.setScene(option.student, false);
      this.store.setMeeting(meetingFor(SCHOOL, option.student, this.state));
      return;
    }
    this.sound.play('choice-select');
    const activity = SCHOOL.activities[option.activity];
    if (activity.free) {
      // buying something: the gold pop-up shows what it cost
      const changes = applyEffects(this.state, activity.effects);
      this.store.setNotice(changes);
      this.showRewardsOf(changes);
      return;
    }
    this.play({ kind: 'activity', activity: option.activity });
  }

  /**
   * Goes on from a meeting: plays the star or a hangout. With `go` false, or
   * if the student refused, goes back to the place without using the slot.
   */
  meet(go = true): void {
    const meeting = this.store.meeting;
    if (!meeting || this.player.playing) return;
    this.store.setMeeting(null);
    if (!go || meeting.refused) {
      this.sound.play('menu-exit');
      this.store.setScene(null, false);
      return;
    }
    this.sound.play('window-advance');
    // the save's seed, so a reload picks the same hangout
    const { seed, time } = this.state.calendar;
    this.play(pickHangout(SCHOOL, meeting.student, this.state, seededRoll(seed, 'hangout', meeting.student, time)));
  }

  /** Gives the student from the slot's hangout or star a gift, on the last beat; once per slot. */
  gift(item: string): void {
    const beats = this.store.beats;
    if (!beats?.student || beats.giftGiven) return;
    this.sound.play('choice-select');
    const changes = giveGift(SCHOOL, this.state, beats.student, item);
    this.store.addGiftBeats(beatsFor(SCHOOL, INTEL, changes, this.state.gold));
    this.showBeat();
  }

  /** Shows the next beat, or moves on after the last. */
  nextBeat(): void {
    const beats = this.store.beats;
    if (!beats) return;
    if (beats.index < beats.list.length - 1) {
      this.sound.play('window-advance');
      this.store.nextBeat();
      this.showBeat();
      return;
    }
    this.continue();
  }

  /**
   * Moves on from the beats or Friday. After something that used the slot,
   * moves to the next slot that isn't lost, through Friday when the week ends.
   */
  continue(): void {
    this.sound.play('window-advance');
    const { beats, friday } = this.store;
    this.store.setBeats(null);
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
    if (beats && !beats.usedSlot) {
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
    // a hangout or star puts the student on the stage; events play on a blank one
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
      this.store.setBeats({ list: [], index: 0, giftGiven: true, usedSlot });
      this.continue();
      return;
    }
    if (list.length === 0) list.push({ text: 'Nothing much came of it.' });
    this.store.setBeats({ list, index: 0, student, giftGiven: false, usedSlot });
    this.showBeat();
  }

  /** Plays the reward of the beat showing, if it has one. */
  private showBeat(): void {
    const beats = this.store.beats;
    const reward = beats?.list[beats.index]?.reward;
    // a beat's banner replaces any still showing: the player has tapped on
    if (reward) this.showReward(reward, true);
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

  /** Who can be given a gift afterwards: the student hung out with, not after events or `auto` stars. */
  private playedStudent(played: PlayedScene): string | undefined {
    if (played.kind === 'hangout') return played.student;
    if (played.kind === 'star' && !SCHOOL.stars[played.star].auto) return SCHOOL.stars[played.star].student;
    return undefined;
  }
  // #endregion

  // #region Rewards

  /** Shows the rewards in changes as they happen: those a story gives through ink, as the line after them starts, and purchases. */
  private showRewardsOf(changes: Parameters<typeof rewardsOf>[0][]): void {
    for (const change of changes) rewardsOf(change, this.state.gold).forEach((reward) => this.showReward(reward));
  }

  /**
   * Shows a reward, Persona-style, with the reward sound: bond as notes on
   * the student, a stat as notes and a banner, a rank as a banner, gold as
   * the pop-up in the corner. `now` shows its banner straight away instead
   * of after those queued.
   */
  private showReward(reward: Reward, now = false): void {
    this.sound.play(REWARD_SOUND);
    switch (reward.kind) {
      case 'bond':
        this.playNotes('bond-note', reward.student);
        break;
      case 'stat':
        this.playNotes('stat-note', this.store.withStudent);
        this.showBanner(bannerText(reward)!, now);
        break;
      case 'rank':
        this.showBanner(bannerText(reward)!, now);
        break;
      case 'gold': {
        const pop = { amount: reward.amount, total: reward.total, id: this.rewardId++ };
        this.store.setGoldPop(pop);
        this.time.delayedCall(GOLD_POP_MS, () => {
          if (this.store.goldPop?.id === pop.id) this.store.setGoldPop(null);
        });
        break;
      }
    }
  }

  /** Counts pop-ups and banners, so each is told from the last. */
  private rewardId = 0;

  /**
   * Rising notes around a character's head, or the middle of the stage if
   * they aren't on it. A little below `face`: portraits fill the stage, so
   * notes starting at the face would leave it almost at once.
   */
  private playNotes(fx: string, character: string | null): void {
    const follow = character ? this.player.stage.characterImage(character) : undefined;
    this.fx.play(fx, follow ? { at: { follow, point: [0.5, NOTE_POINT] } } : {});
  }

  /** Queues a banner (or with `now`, replaces them); each shows for `BANNER_MS`, one after another. */
  private showBanner(text: string, now = false): void {
    const { store } = this;
    const banner = { text, id: this.rewardId++ };
    if (now) store.setBanners([banner]);
    else store.addBanner(banner);
    if (store.banners[0].id === banner.id) this.expireBanner(banner.id);
  }

  /** Takes banner `id` down after `BANNER_MS`, unless it's gone already, then times the next. */
  private expireBanner(id: number): void {
    this.time.delayedCall(BANNER_MS, () => {
      const { store } = this;
      if (store.banners[0]?.id !== id) return;
      store.shiftBanner();
      const next = store.banners[0];
      if (next) this.expireBanner(next.id);
    });
  }
  // #endregion
}
