import { makeAutoObservable } from 'mobx';
import type { Change, Meeting } from '../../model/school';

/** After Thursday: the briefing on what the player knows, then the royale (its own scene). */
export type Friday = { stage: 'briefing' };

/**
 * A transition card over the whole screen: the day ("Saturday · Six days
 * until the royale"), or a break between the things that happen in a day.
 * It plays by itself; the player can't tap past it.
 */
export type Card = { title?: string; text: string };

/** How long a transition card plays: fading in, held to read, fading out. */
export const CARD_MS = 3600;

/** Going up to a student, a tap per step: their `greeting`, then what's coming and "Hang out?" (`ask`). */
export type MeetingStep = 'greeting' | 'ask';

/**
 * Where School's flow is: exactly one of these at a time, so the message box
 * and the stage follow from it, and nothing else can be half-open.
 * - `card`: a transition card plays (between days, or between what happens in a day); no input
 * - `map`: the campus map, where every day starts; `picked` is the place the
 *   map has moved to, asking "Go here?"
 * - `here`: at a place, picking what to do (`notice`: what a free activity, a purchase, just did)
 * - `meeting`: went up to a student, one step at a time (`step`)
 * - `scene`: a story is playing (a star, hangout, activity or event); it owns the stage
 * - `friday`: the briefing before the royale
 */
export type Screen =
  | { kind: 'card'; card: Card }
  | { kind: 'map'; picked?: string }
  | { kind: 'here'; notice?: Change[] }
  | { kind: 'meeting'; meeting: Meeting; step: MeetingStep }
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
  screen: Screen = { kind: 'map' };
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

  /** Busy with something the player has to finish first (a card, a meeting, a story, Friday), so they can't go anywhere or pick anything. */
  get busy(): boolean {
    return this.screen.kind !== 'here' && this.screen.kind !== 'map';
  }

  /** A story is playing: it owns the stage and the box, and the menu is shut. */
  get inStory(): boolean {
    return this.screen.kind === 'scene';
  }

  /** The menu can't open: during a story or a card, which play by themselves. */
  get menuLocked(): boolean {
    return this.screen.kind === 'scene' || this.screen.kind === 'card';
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

  /** Moves a meeting on to its next step. */
  setMeetingStep(step: MeetingStep): void {
    if (this.screen.kind === 'meeting') this.screen.step = step;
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
