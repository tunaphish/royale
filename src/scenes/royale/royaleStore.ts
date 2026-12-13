import { makeAutoObservable, observableRef } from 'mobx';
import type { RoyaleViewModel } from '../../model/royale/view';

/**
 * Where the royale is on screen, exactly one of:
 * - `busy`: things play out on their own (arriving, a bell between stories); the box has nothing to pick.
 * - `story`: a story is in the box (the place's line, a storylet, a bell).
 * - `here`: the player's move at a place: the storylets left, or leaving.
 * - `travel`: the travel menu, over everything: the map, the player's things, the ways out.
 * - `fight`: a fight waits; tapping on goes into Battle.
 * - `results`: the run is over.
 */
export type Screen = 'busy' | 'story' | 'here' | 'travel' | 'fight' | 'results';

/**
 * The royale's state for the views, and only state: the scene writes it
 * (the screen, the lines, and the view model it works out from the run with
 * `royaleView`), and `RoyaleView` reads it, dumbly. Where the run is lives
 * in the run itself (`state.royale`), so it survives a reload.
 */
export class RoyaleStore {
  screen: Screen = 'busy';
  /** What happened since the player last picked something, for the box. */
  lines: string[] = [];
  /** Everything the box and the travel menu show, worked out from the run (`model/royale/view.ts`). */
  view: RoyaleViewModel | null = null;
  /** Fading out to another scene. */
  leaving = false;

  constructor() {
    makeAutoObservable(this, { view: observableRef });
  }

  /** The player can pick something: at a place or in the travel menu, not leaving. */
  get canPick(): boolean {
    return (this.screen === 'here' || this.screen === 'travel') && !this.leaving;
  }

  setScreen(screen: Screen): void {
    this.screen = screen;
  }

  setLines(lines: string[]): void {
    this.lines = lines;
  }

  addLines(lines: string[]): void {
    if (lines.length > 0) this.lines = [...this.lines, ...lines];
  }

  setView(view: RoyaleViewModel): void {
    this.view = view;
  }

  setLeaving(leaving: boolean): void {
    this.leaving = leaving;
  }
}
