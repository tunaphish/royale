import { makeAutoObservable } from 'mobx';
import type { Change, Meeting } from '../../model/school';
import type { Beat } from '../../model/schoolText';
import type { RoyaleResult } from '../../model/royaleStub';

/** Between Thursday afternoon and Saturday: the briefing, then the royale's results. */
export type Friday = { stage: 'briefing' } | { stage: 'results'; result: RoyaleResult };

/** What a scene or activity did, one beat at a time; tapping past the last moves on. */
export type Beats = {
  list: Beat[];
  /** The beat showing. */
  index: number;
  /** The student it was done with, who can be given a gift on the last beat. */
  student?: string;
  giftGiven: boolean;
  /** Moving on goes to the next slot. False after events and `auto` stars, which happen on their own. */
  usedSlot: boolean;
};

/** A gold pop-up in the stage's corner. `id` tells one pop-up from the next. */
export type GoldPop = { amount: number; total: number; id: number };

/** A Persona-style banner over the stage (a stat or rank going up). */
export type Banner = { text: string; id: number };

/** The menu's tabs, opened from the button on the stage. */
export const MENU_TABS = ['status', 'constellation', 'students', 'settings'] as const;
export type MenuTab = (typeof MENU_TABS)[number];

export class SchoolStore {
  /** The list of places is open ("Go somewhere else…"), instead of what to do here. */
  choosingPlace = false;
  /** The student the player just went up to: their greeting, and what's coming. */
  meeting: Meeting | null = null;
  /** What the slot just played did, as beats; moving past the last goes on. */
  beats: Beats | null = null;
  /** The gold pop-up showing, if any. */
  goldPop: GoldPop | null = null;
  /** Banners waiting to show, the first showing. */
  banners: Banner[] = [];
  /** What a free activity (shopping) just did; shown in the location panel. */
  notice: Change[] | null = null;
  /** Set once Thursday afternoon is over, until the next week starts. */
  friday: Friday | null = null;
  /** The open menu tab, over everything but a story; null when the menu is closed. */
  menu: MenuTab | null = null;
  /** The menu opens on the tab it was last left on. */
  lastTab: MenuTab = 'status';
  /** The constellation's star picked to read about. */
  selectedStar: string | null = null;
  /** The student whose profile the students tab shows. */
  selectedStudent: string | null = null;
  /** Fading out to the main menu. */
  leaving = false;
  /** The student the player went up to or is hanging out with: on the stage until they continue. */
  withStudent: string | null = null;
  /** A day event is playing, or its result shows: the stage is blank. */
  inEvent = false;
  /** A story owns the stage (its tags set it); School leaves it alone until the story is over and reset. */
  stageHeld = false;

  constructor() {
    makeAutoObservable(this);
  }

  setChoosingPlace(choosing: boolean): void {
    this.choosingPlace = choosing;
  }

  setMeeting(meeting: Meeting | null): void {
    this.meeting = meeting;
  }

  setBeats(beats: Beats | null): void {
    this.beats = beats;
  }

  nextBeat(): void {
    if (this.beats) this.beats.index += 1;
  }

  /** A gift's beats, shown next; no more gifts after it. */
  addGiftBeats(list: Beat[]): void {
    if (!this.beats) return;
    this.beats.list.push(...list);
    this.beats.giftGiven = true;
    this.beats.index += 1;
  }

  setGoldPop(pop: GoldPop | null): void {
    this.goldPop = pop;
  }

  addBanner(banner: Banner): void {
    this.banners.push(banner);
  }

  setBanners(banners: Banner[]): void {
    this.banners = banners;
  }

  shiftBanner(): void {
    this.banners.shift();
  }

  setNotice(notice: Change[] | null): void {
    this.notice = notice;
  }

  setFriday(friday: Friday | null): void {
    this.friday = friday;
  }

  setMenu(tab: MenuTab | null): void {
    this.menu = tab;
    if (tab) this.lastTab = tab;
    this.selectedStar = null;
  }

  /** What's on the stage during and after a scene: who the player is with, and whether it's a day event. */
  setScene(withStudent: string | null, inEvent: boolean): void {
    this.withStudent = withStudent;
    this.inEvent = inEvent;
  }

  setStageHeld(held: boolean): void {
    this.stageHeld = held;
  }

  setLeaving(leaving: boolean): void {
    this.leaving = leaving;
  }

  selectStudent(student: string | null): void {
    this.selectedStudent = student;
  }

  selectStar(star: string | null): void {
    this.selectedStar = star;
  }
}
