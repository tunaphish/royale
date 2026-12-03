import { makeAutoObservable } from 'mobx';

/**
 * The royale's UI state. Where the run is (a meeting, a fight, a notice, the
 * end) lives in the run itself (`state.royale`), so it survives a reload; this
 * holds only what's on screen around it.
 */
export class RoyaleStore {
  /** What the last action did, for the box. */
  lines: string[] = [];
  /** The list of linked nodes to move to is open. */
  moving = false;
  /** A linked node picked to move to: the box offers to go, or go carefully. */
  selected: string | null = null;
  /** A story is playing: it owns the stage and the box. */
  inStory = false;
  /** Fading out to another scene. */
  leaving = false;

  constructor() {
    makeAutoObservable(this);
  }

  setLines(lines: string[]): void {
    this.lines = lines;
  }

  setMoving(moving: boolean): void {
    this.moving = moving;
    if (!moving) this.selected = null;
  }

  select(node: string | null): void {
    this.selected = node;
    if (node) this.moving = true;
  }

  setInStory(inStory: boolean): void {
    this.inStory = inStory;
  }

  setLeaving(leaving: boolean): void {
    this.leaving = leaving;
  }
}
