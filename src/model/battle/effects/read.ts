import type { EnemyEffectModule } from './types';

/**
 * Reading the player: a blow on the same limb as the blow before it is
 * caught: no damage, and the player's actives are set back `delayMs` (the
 * ones cooling down, and the one that struck when its cooldown starts).
 */
export interface ReadEffect {
  kind: 'read';
  delayMs: number;
}

export const read: EnemyEffectModule<ReadEffect> = {
  kind: 'read',
  onBlow: (effect, { enemy }, blow) => {
    const same = enemy.lastLimb === blow.limb;
    enemy.lastLimb = blow.limb;
    return same ? { events: [{ kind: 'caught', limb: blow.limb, arc: blow.arc, delayMs: effect.delayMs }], stop: true } : null;
  },
  check: (effect, where, c) => c.notNegative(`${where}.delayMs`, effect.delayMs),
};
