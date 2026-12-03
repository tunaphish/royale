import { makeAutoObservable } from 'mobx';

/** After Thursday: the briefing story on what the player knows, then the royale (its own scene). */
export type Friday = { stage: 'briefing' };

/**
 * Where School's flow is: exactly one of these at a time, so the message box
 * and the stage follow from it, and nothing else can be half-open.
 * Every message in the box is a story (`StoryBox`); the screen says which and
 * what the stage shows around it.
 * - `card`: a transition card plays (between days, or between what happens in a day); no input
 * - `map`: the campus map, where every day starts; `picked` is the place the
 *   map has moved to, whose description story asks "Go here?"
 * - `here`: at a place, picking what to do
 * - `meeting`: went up to a student: their greeting story asks "Hang out?"
 * - `scene`: a scene's story is playing (a hangout, activity or event); it owns the stage
 * - `friday`: the briefing story before the royale
 */
export type Screen =
  | { kind: 'card' }
  | { kind: 'map'; picked?: string }
  | { kind: 'here' }
  | { kind: 'meeting'; student: string }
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

  /** A story is in the message box: a scene, a greeting, a place's description on the map, the briefing. */
  get talking(): boolean {
    const { screen } = this;
    return screen.kind === 'scene' || screen.kind === 'meeting' || screen.kind === 'friday' || (screen.kind === 'map' && screen.picked !== undefined);
  }

  /** The menu can't open: while a story is in the box, or a card plays. */
  get menuLocked(): boolean {
    return this.talking || this.screen.kind === 'card';
  }

  /** The student on the stage: the one the player went up to, or is hanging out with. */
  get withStudent(): string | null {
    const { screen } = this;
    if (screen.kind === 'meeting') return screen.student;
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
