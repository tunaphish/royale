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
  /** The student it was done with: on the stage, and given a gift on the last beat. */
  student?: string;
  giftGiven: boolean;
  /** Moving on goes to the next slot. False after events and `auto` stars, which happen on their own. */
  usedSlot: boolean;
  /** After a day event: the stage stays blank. */
  event: boolean;
};

/**
 * Where School's flow is: exactly one of these at a time, so the message box
 * and the stage follow from it, and nothing else can be half-open.
 * - `here`: at a place, picking what to do (`notice`: what a free activity, a purchase, just did)
 * - `places`: the list of places to go ("Go somewhere else…")
 * - `meeting`: went up to a student: their greeting and what's coming
 * - `scene`: a story is playing (a star, hangout, activity or event); it owns the stage
 * - `beats`: what that did, one beat at a time
 * - `friday`: the briefing, then the royale's results
 */
export type Screen =
  | { kind: 'here'; notice?: Change[] }
  | { kind: 'places' }
  | { kind: 'meeting'; meeting: Meeting }
  | { kind: 'scene'; student?: string; event: boolean }
  | { kind: 'beats'; beats: Beats }
  | { kind: 'friday'; friday: Friday };

/** The menu's tabs, opened from the button on the stage. */
export const MENU_TABS = ['status', 'constellation', 'students', 'settings'] as const;
export type MenuTab = (typeof MENU_TABS)[number];

/**
 * School's UI state: where the flow is (`screen`), and the menu, which opens
 * over any screen but a story.
 */
export class SchoolStore {
  screen: Screen = { kind: 'here' };
  /** The open menu tab; null when the menu is closed. */
  menu: MenuTab | null = null;
  /** The menu opens on the tab it was last left on. */
  lastTab: MenuTab = 'status';
  /** The constellation's star picked to read about. */
  selectedStar: string | null = null;
  /** The student whose profile the students tab shows. */
  selectedStudent: string | null = null;
  /** Fading out to the main menu. */
  leaving = false;

  constructor() {
    makeAutoObservable(this);
  }

  /** Busy with something the player has to finish first (a meeting, a story, beats, Friday), so they can't go anywhere or pick anything. */
  get busy(): boolean {
    return this.screen.kind !== 'here' && this.screen.kind !== 'places';
  }

  /** A story is playing: it owns the stage and the box, and the menu is shut. */
  get inStory(): boolean {
    return this.screen.kind === 'scene';
  }

  /** The student on the stage: the one the player went up to, is hanging out with, or just did something with. */
  get withStudent(): string | null {
    const { screen } = this;
    if (screen.kind === 'meeting') return screen.meeting.student;
    if (screen.kind === 'scene') return screen.student ?? null;
    if (screen.kind === 'beats') return screen.beats.student ?? null;
    return null;
  }

  /** A day event is playing, or its beats show: the stage is blank. */
  get inEvent(): boolean {
    const { screen } = this;
    return (screen.kind === 'scene' && screen.event) || (screen.kind === 'beats' && screen.beats.event);
  }

  setScreen(screen: Screen): void {
    this.screen = screen;
  }

  nextBeat(): void {
    if (this.screen.kind === 'beats') this.screen.beats.index += 1;
  }

  /** A gift's beats, shown next; no more gifts after it. */
  addGiftBeats(list: Beat[]): void {
    if (this.screen.kind !== 'beats') return;
    const { beats } = this.screen;
    beats.list.push(...list);
    beats.giftGiven = true;
    beats.index += 1;
  }

  setMenu(tab: MenuTab | null): void {
    this.menu = tab;
    if (tab) this.lastTab = tab;
    this.selectedStar = null;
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
