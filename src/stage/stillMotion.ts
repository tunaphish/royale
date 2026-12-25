import type { StillMotion } from '../data/stills';

/** Moves a still (`data/stills.ts`): step it with the time that passed, and it says where the sway is and how strong the glow is. */
export class StillMover {
  /** Where in the sway it is, in radians. */
  phase = 0;
  /** 0 to 1. */
  glow = 0;
  private at = 0;

  constructor(private readonly def: StillMotion) {
    this.step(0);
  }

  step(ms: number): void {
    this.at += ms;
    this.phase = ((this.at / this.def.swayMs) * 2 * Math.PI) % (2 * Math.PI);
    const { glow } = this.def;
    if (!glow) return;
    const turn = (this.at / glow.ms) * 2 * Math.PI;
    // waves that never line up look like a flame; one sharp peak each turn is a glint
    const level = glow.kind === 'fire'
      ? 0.5 + 0.25 * Math.sin(turn) + 0.15 * Math.sin(turn * 2.7 + 1) + 0.1 * Math.sin(turn * 6.1 + 2)
      : Math.max(0, Math.sin(turn)) ** 8;
    this.glow = glow.low + (glow.high - glow.low) * level;
  }
}
