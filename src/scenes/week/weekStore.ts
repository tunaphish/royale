import { makeAutoObservable, observableRef } from 'mobx';
import type { WeekViewModel } from '../../model/week/view';

/**
 * Where the week is on screen, exactly one of:
 * - `busy`: things play out on their own; nothing to pick.
 * - `story`: a story is in the box.
 * - `stance`: Sunday's named stances, as cards.
 * - `pick`: between slots: the schedule's modal, to join a session, or go on to the slot that's next.
 * - `reward`: after a won fight: the spoils' modal, one tap each.
 * - `cards`: a technique offer from the spoils, to pick one or go back.
 * - `shop`: at a shop.
 * - `over`: the run is won or lost.
 */
export type Screen = 'busy' | 'story' | 'stance' | 'pick' | 'reward' | 'cards' | 'shop' | 'over';

export const MENU_TABS = ['stances', 'settings'] as const;
export type MenuTab = (typeof MENU_TABS)[number];

/**
 * Technique cards over the stage: the spoils' offer (`reward`, back to the
 * spoils), an event's offer (`offer`, can be skipped), or one given (`given`, taken with a tap).
 */
export type CardPrompt = { ids: string[]; mode: 'reward' | 'offer' | 'given' };

/** Words that float up over the stage: a hurt, like a blow in a fight. */
export type Popup = { id: number; text: string; kind: 'hurt' | 'heal' };

/** The week's state for the views, and only state: the scene writes it, `WeekView` reads it. The run itself is in the save. */
export class WeekStore {
  screen: Screen = 'busy';
  menu: MenuTab | null = null;
  lastTab: MenuTab = 'stances';
  /** What's picked up on the Stances tab: a slot, or (`slot` null) which named stance one is. */
  held: { stance: number; slot: number | null } | null = null;
  /** The session picked on the schedule, before joining. */
  picked: string | null = null;
  /** The schedule opened from the corner, outside `pick` (to look, not join). */
  calendarOpen = false;
  /** Technique cards over the stage, if any. */
  cards: CardPrompt | null = null;
  /** The spoils' technique offer open on `cards` (its index in the spoils). */
  rewardIndex: number | null = null;
  /** The day and slot in the corner ("Monday Morning"): changed by the scene between slots. */
  chip = '';
  /** Between slots: everything but the corner's calendar fades out. */
  shifting = false;
  /** HUD items just gotten (`ItemView.key`): they pop in. */
  fresh: ReadonlySet<string> = new Set();
  /** Counts gold changes, so the HUD's gold pulses on each. */
  goldCount = 0;
  /** Counts hurts and heals, so the HUD's health replays its shake or glow (the last of them). */
  hpCount = 0;
  hpFlash: 'hurt' | 'heal' | null = null;
  popups: Popup[] = [];
  view: WeekViewModel | null = null;

  constructor(private readonly exit: { readonly leaving: boolean }) {
    makeAutoObservable(this, { view: observableRef, fresh: observableRef });
  }

  /** The player's move: the menu can open, and potions can be drunk. */
  get canPick(): boolean {
    return ['stance', 'pick', 'reward', 'cards', 'shop'].includes(this.screen) && !this.shifting && !this.exit.leaving;
  }

  setScreen(screen: Screen): void {
    this.screen = screen;
    if (!this.canPick) this.menu = null;
  }

  setMenu(tab: MenuTab | null): void {
    this.menu = tab;
    if (tab) this.lastTab = tab;
    this.held = null;
  }

  setHeld(held: { stance: number; slot: number | null } | null): void {
    this.held = held;
  }

  setCards(cards: CardPrompt | null): void {
    this.cards = cards;
  }

  setRewardIndex(index: number | null): void {
    this.rewardIndex = index;
  }

  setPicked(session: string | null): void {
    this.picked = session;
  }

  setCalendarOpen(open: boolean): void {
    this.calendarOpen = open;
  }

  setChip(chip: string): void {
    this.chip = chip;
  }

  setShifting(shifting: boolean): void {
    this.shifting = shifting;
    if (shifting) this.menu = null;
  }

  setFresh(keys: ReadonlySet<string>): void {
    this.fresh = keys;
  }

  pulseGold(): void {
    this.goldCount += 1;
  }

  flashHp(kind: 'hurt' | 'heal'): void {
    this.hpCount += 1;
    this.hpFlash = kind;
  }

  addPopup(popup: Popup): void {
    this.popups.push(popup);
  }

  removePopup(id: number): void {
    this.popups = this.popups.filter((p) => p.id !== id);
  }

  setView(view: WeekViewModel): void {
    this.view = view;
  }
}
