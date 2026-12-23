import { EYE_GLOW } from '../../data/rigs/eyeGlow';

/** Eyes lighting up and going out: step it with the time that passed and how much they should glow (0 to 1). */
export class Glow {
  /** How lit they are, before they waver. */
  private level = 0;
  private at = 0;

  step(ms: number, target: number): number {
    const { inMs, outMs, pulse } = EYE_GLOW;
    this.level = target > this.level
      ? Math.min(target, this.level + ms / inMs)
      : Math.max(target, this.level - ms / outMs);
    this.at = (this.at + ms / pulse.ms) % 1;
    return this.level * (1 - pulse.share * (0.5 - 0.5 * Math.cos(2 * Math.PI * this.at)));
  }
}
