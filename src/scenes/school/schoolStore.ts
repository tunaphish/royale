import { makeAutoObservable } from 'mobx';
import type { Change, Meeting } from '../../model/school';

/** After Thursday: the briefing on what the player knows, then the royale (its own scene). */
export type Friday = { stage: 'briefing' };

/**
 * Where School's flow is: exactly one of these at a time, so the message box
 * and the stage follow from it, and nothing else can be half-open.
 * - `day`: the card between days ("Six days until the royale"); moving on
 *   checks the day's events (`events`, as `School.arrive` takes them)
 * - `here`: at a place, picking what to do (`notice`: what a free activity, a purchase, just did)
 * - `places`: the list of places to go ("Go somewhere else…")
 * - `meeting`: went up to a student: their greeting and what's coming
 * - `scene`: a story is playing (a star, hangout, activity or event); it owns the stage
 * - `friday`: the briefing before the royale
 */
export type Screen =
  | { kind: 'day'; events: 'all' | 'scripted' }
  | { kind: 'here'; notice?: Change[] }
  | { kind: 'places' }
  | { kind: 'meeting'; meeting: Meeting }
  | { kind: 'scene'; student?: string; event: boolean }
  | { kind: 'friday'; friday: Friday };

/** The menu's tabs, opened from the button on the stage. */
export const MENU_TABS = ['status', 'bag', 'intel', 'constellation', 'students', 'settings'] as const;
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

  /** Busy with something the player has to finish first (the day card, a meeting, a story, Friday), so they can't go anywhere or pick anything. */
  get busy(): boolean {
    return this.screen.kind !== 'here' && this.screen.kind !== 'places';
  }

  /** A story is playing: it owns the stage and the box, and the menu is shut. */
  get inStory(): boolean {
    return this.screen.kind === 'scene';
  }

  /** The menu can't open: during a story, and on the card between days. */
  get menuLocked(): boolean {
    return this.screen.kind === 'scene' || this.screen.kind === 'day';
  }

  /** The student on the stage: the one the player went up to, or is hanging out with. */
  get withStudent(): string | null {
    const { screen } = this;
    if (screen.kind === 'meeting') return screen.meeting.student;
    if (screen.kind === 'scene') return screen.student ?? null;
    return null;
  }

  /** A day event is playing: the stage is blank. */
  get inEvent(): boolean {
    return this.screen.kind === 'scene' && this.screen.event;
  }

  setScreen(screen: Screen): void {
    this.screen = screen;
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
