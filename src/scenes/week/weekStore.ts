import { makeAutoObservable, observableRef } from 'mobx';
import type { WeekViewModel } from '../../model/week/view';

/**
 * Where the week is on screen, exactly one of:
 * - `busy`: things play out on their own; nothing to pick.
 * - `story`: a story is in the box.
 * - `boon`: Sunday's boons.
 * - `pick`: between camps: the map, and the camps to join.
 * - `camp`: a camp picked on the map: what it holds, Join or Not now.
 * - `reward`: after a won fight: a technique to pick.
 * - `shop`: at a shop.
 * - `over`: the run is won or lost.
 */
export type Screen = 'busy' | 'story' | 'boon' | 'pick' | 'camp' | 'reward' | 'shop' | 'over';

export const MENU_TABS = ['build', 'bag', 'settings'] as const;
export type MenuTab = (typeof MENU_TABS)[number];

/** The week's state for the views, and only state: the scene writes it, `WeekView` reads it. The run itself is in the save. */
export class WeekStore {
  screen: Screen = 'busy';
  menu: MenuTab | null = null;
  lastTab: MenuTab = 'build';
  /** The camp picked on the map, before joining. */
  picked: string | null = null;
  view: WeekViewModel | null = null;

  constructor(private readonly exit: { readonly leaving: boolean }) {
    makeAutoObservable(this, { view: observableRef });
  }

  /** The player's move: the menu can open. */
  get canPick(): boolean {
    return ['boon', 'pick', 'camp', 'reward', 'shop'].includes(this.screen) && !this.exit.leaving;
  }

  /** The week's map is over the stage. */
  get showingMap(): boolean {
    return (this.screen === 'pick' || this.screen === 'camp') && this.menu === null;
  }

  setScreen(screen: Screen): void {
    this.screen = screen;
    if (!this.canPick) this.menu = null;
  }

  setMenu(tab: MenuTab | null): void {
    this.menu = tab;
    if (tab) this.lastTab = tab;
  }

  setPicked(camp: string | null): void {
    this.picked = camp;
  }

  setView(view: WeekViewModel): void {
    this.view = view;
  }
}
