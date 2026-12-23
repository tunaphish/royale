import { BREATH_CHANGE_MS, BREATHS, type BreathDef } from '../../data/rigs/breathing';

/** The parts of a breath, as shares of it: in, held, out, then a rest. */
const IN = 0.38;
const HELD = 0.06;
const OUT = 0.44;

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** How full the chest is at `t` (0 to 1) of a breath, 0 to 1. */
export const breathShape = (t: number): number => {
  if (t < IN) return smooth(t / IN);
  if (t < IN + HELD) return 1;
  if (t < IN + HELD + OUT) return 1 - smooth((t - IN - HELD) / OUT);
  return 0;
};

/**
 * A character's breathing: step it with the time that passed and the breath
 * they're taking, and it says how far the chest is up, in drawn pixels.
 * Another breath is eased into, so the chest never jumps.
 */
export class Breath {
  private at = 0;
  private lift: number = BREATHS.calm.lift;
  private pace: number = 1 / BREATHS.calm.ms;

  step(ms: number, { lift, ms: length }: BreathDef): number {
    const ease = Math.min(ms / BREATH_CHANGE_MS, 1);
    this.lift += (lift - this.lift) * ease;
    this.pace += (1 / length - this.pace) * ease;
    this.at = (this.at + ms * this.pace) % 1;
    return this.lift * breathShape(this.at);
  }
}
