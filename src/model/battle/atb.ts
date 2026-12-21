/**
 * A stance's ATB bar: what its slots' actions are paid from
 * (`docs/living/battle.md`, "Stances and ATB"). It refills over time; an
 * action takes its cost when it's used (a charge, when it's let go), and a
 * hold drains it while it's held.
 * Paying more than it holds takes it below empty: the stance is exhausted
 * (its slots do nothing, and blows do double) until it refills back to empty.
 */
export class Atb {
  /** Bars in it: from below 0 (overspent, locked) to `bars`. */
  value: number;

  constructor(
    /** How many bars it holds. */
    readonly bars: number,
    /** How long one bar takes to refill, in ms. */
    readonly refillMs: number,
    /** Full at the start, else empty. */
    full = false,
    /** How fast it refills, as a multiple (Quick Hands). */
    readonly rate = 1,
  ) {
    this.value = full ? bars : 0;
  }

  /** Overspent: below empty, until it refills to empty. */
  get locked(): boolean {
    return this.value < 0;
  }

  /** Whether it holds at least `cost` now. */
  covers(cost: number): boolean {
    return this.value >= cost;
  }

  /** Takes `cost` off, however little it holds: it can go below empty. Returns whether that locked it out. */
  spend(cost: number): boolean {
    const was = this.locked;
    this.value -= cost;
    return !was && this.locked;
  }

  /** Gives `cost` back (a clean answer), up to full. */
  refund(cost: number): void {
    this.value = Math.min(this.bars, this.value + cost);
  }

  /** `ms` pass: it refills, up to full. */
  refill(ms: number): void {
    this.value = Math.min(this.bars, this.value + (ms * this.rate) / this.refillMs);
  }
}
