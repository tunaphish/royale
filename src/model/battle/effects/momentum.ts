import type { EnemyEffectModule } from './types';

/**
 * Momentum: every blow of the enemy's that isn't clashed or answered (it
 * hurts or is blocked) is a stack, up to `maxStacks`; each makes wind-ups
 * and rests `perStack` shorter (0.1: 10%). A clash, an answer, or breaking
 * any of its techniques takes every stack away.
 */
export interface MomentumEffect {
  kind: 'momentum';
  perStack: number;
  maxStacks: number;
}

export const momentum: EnemyEffectModule<MomentumEffect> = {
  kind: 'momentum',
  hitLanded: (effect, { enemy }) => {
    enemy.momentum = Math.min(effect.maxStacks, enemy.momentum + 1);
  },
  countered: (_effect, { enemy }) => {
    enemy.momentum = 0;
  },
  haste: (effect, { enemy }) => Math.max(0, 1 - effect.perStack * enemy.momentum),
  stacks: (_effect, { enemy }) => enemy.momentum,
  check: (effect, where, c) => {
    if (!(effect.perStack > 0 && effect.perStack * effect.maxStacks < 1)) c.fail(`${where}.perStack`, `must be over 0, and perStack × maxStacks under 1 (is ${effect.perStack} × ${effect.maxStacks})`);
    if (!(Number.isInteger(effect.maxStacks) && effect.maxStacks >= 1)) c.fail(`${where}.maxStacks`, `must be a whole number, at least 1 (is ${effect.maxStacks})`);
  },
};
