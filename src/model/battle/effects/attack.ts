import type { EnemyAttackDef } from '../types';
import type { EnemyEffectModule } from './types';

/** A signature attack: used as soon as it's off its cooldown (from its last use), woven into the rotation. */
export interface AttackEffect {
  kind: 'attack';
  attack: EnemyAttackDef;
  cooldownMs: number;
}

export const attack: EnemyEffectModule<AttackEffect> = {
  kind: 'attack',
  take: (effect, { enemy }, clock) => enemy.announce(effect.attack, clock),
  check: (effect, where, c) => {
    c.attack(`${where} "${effect.attack.name}"`, effect.attack);
    c.notNegative(`${where}.cooldownMs`, effect.cooldownMs);
  },
};
