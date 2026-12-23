/** How long each beat of an impact frame lasts, and how often one can come. */
export interface ImpactTiming {
  /** The first frame, in ms. */
  holdMs: number;
  /** Then the same with ink and paper swapped, in ms. */
  flipMs: number;
  /** At least this long from one to the next, in ms: these are full-screen flashes, so they never strobe. */
  apartMs: number;
}

/** An impact frame's clock: when one may start, and which beat it's on. Times are in ms, on any clock. */
export class ImpactState {
  private startedAt = -Infinity;

  /** Starts one at `now`, unless the last was too recent. Whether it did. */
  start(timing: ImpactTiming, now: number): boolean {
    if (now - this.startedAt < timing.apartMs) return false;
    this.startedAt = now;
    return true;
  }

  /** The beat at `now`; null when none is up. */
  beat(timing: ImpactTiming, now: number): 'hold' | 'flip' | null {
    const t = now - this.startedAt;
    if (t < 0 || t >= timing.holdMs + timing.flipMs) return null;
    return t < timing.holdMs ? 'hold' : 'flip';
  }
}
