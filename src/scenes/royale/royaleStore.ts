import { makeAutoObservable, observableRef } from 'mobx';
import type { RoyaleViewModel } from '../../model/royale/view';

/**
 * Where the royale is on screen, exactly one of:
 * - `busy`: things play out on their own (arriving, between stories); the box has nothing to pick.
 * - `story`: a story is in the box (the place's line, a storylet, a bell, the news).
 * - `here`: the player's move at a place: the storylets left, or Leave; the menu opens over it.
 * - `way`: a place picked on the menu's map: its line asks "Go here?".
 * - `results`: the run is over.
 */
export type Screen = 'busy' | 'story' | 'here' | 'way' | 'results';

/** The menu's tabs, the same menu as School's: the run (map, HP, the ways out), the bag (potions, finds), settings. */
export const MENU_TABS = ['run', 'bag', 'settings'] as const;
export type MenuTab = (typeof MENU_TABS)[number];

/**
 * The royale's state for the views, and only state: the scene writes it
 * (the screen, the menu, and the view model it works out from the run with
 * `royaleView`), and `RoyaleView` reads it, dumbly. Where the run is lives
 * in the run itself (`state.royale`), so it survives a reload.
 */
export class RoyaleStore {
  screen: Screen = 'busy';
  /** The open menu tab; null when the menu is closed. It opens only at the player's move (`here`). */
  menu: MenuTab | null = null;
  /** The menu opens on the tab it was last left on. */
  lastTab: MenuTab = 'run';
  /** The place picked on the map, whose line is asking "Go here?". */
  picked: string | null = null;
  /** Everything the box and the menu show, worked out from the run (`model/royale/view.ts`). */
  view: RoyaleViewModel | null = null;

  constructor(private readonly exit: { readonly leaving: boolean }) {
    makeAutoObservable(this, { view: observableRef });
  }

  /** The player can pick something: their move at a place, not leaving. */
  get canPick(): boolean {
    return this.screen === 'here' && !this.exit.leaving;
  }

  /** The map is over the stage: the Run tab is open, or a place on it is asking "Go here?". */
  get showingMap(): boolean {
    return this.screen === 'way' || (this.screen === 'here' && this.menu === 'run');
  }

  /** A story is in the box. */
  get talking(): boolean {
    return this.screen === 'story' || this.screen === 'way';
  }

  setScreen(screen: Screen): void {
    this.screen = screen;
    if (screen !== 'here' && screen !== 'way') this.menu = null;
  }

  setMenu(tab: MenuTab | null): void {
    this.menu = tab;
    if (tab) this.lastTab = tab;
  }

  setPicked(place: string | null): void {
    this.picked = place;
  }

  setView(view: RoyaleViewModel): void {
    this.view = view;
  }
}
