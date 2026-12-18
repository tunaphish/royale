import type { EnemyAttackDef } from '../types';
import type { EnemyEffectModule } from './types';

/** A signature attack: taken in its rotation, like its plain attacks. */
export interface AttackEffect {
  kind: 'attack';
  attack: EnemyAttackDef;
}

export const attack: EnemyEffectModule<AttackEffect> = {
  kind: 'attack',
  take: (effect, { enemy }, clock) => enemy.announce(effect.attack, clock),
  check: (effect, where, c) => c.attack(`${where} "${effect.attack.name}"`, effect.attack),
};
