import type { EnemyAttackDef, HitDef } from '../types';
import type { EnemyEffectModule } from './types';

/**
 * What honing changes in an attack: `hits`, new hits in place of its own (one
 * cut made two); then each part given replaces every hit's own.
 */
export type HitHoning = Partial<Pick<HitDef, 'offset' | 'width' | 'windupMs' | 'damage'>> & { hits?: HitDef[] };

/**
 * Hone: the enemy's own plain attacks, sharpened. `attacks`, by attack name:
 * new hits in its place, or what changes in each of its hits (its place,
 * width, wind-up, damage). The enemy's other attacks are as they were.
 */
export interface HoneEffect {
  kind: 'hone';
  attacks: Record<string, HitHoning>;
}

/** An attack, honed by `effect`: the same attack if it doesn't name it. */
export const honed = (effect: HoneEffect, attack: EnemyAttackDef): EnemyAttackDef => {
  const honing = effect.attacks[attack.name];
  if (!honing) return attack;
  const { hits = attack.hits, ...parts } = honing;
  return { ...attack, hits: hits.map((hit) => ({ ...hit, ...parts })) };
};

export const hone: EnemyEffectModule<HoneEffect> = {
  kind: 'hone',
  hone: (effect, _ctx, attack) => honed(effect, attack),
  check: (effect, where, c) => {
    const names = Object.keys(effect.attacks);
    if (names.length === 0) c.fail(`${where}.attacks`, 'needs at least one attack to hone');
    for (const name of names) {
      const honing = effect.attacks[name];
      const at = `${where}.attacks["${name}"]`;
      if (honing.hits) c.attack(at, { name, hits: honing.hits });
      if (honing.width !== undefined) c.positive(`${at}.width`, honing.width);
      if (honing.windupMs !== undefined) c.positive(`${at}.windupMs`, honing.windupMs);
      if (honing.damage !== undefined) c.positive(`${at}.damage`, honing.damage);
    }
  },
};
