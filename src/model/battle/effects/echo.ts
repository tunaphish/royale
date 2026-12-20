import type { EnemyAttackDef } from '../types';
import type { EnemyEffectModule } from './types';

/**
 * Echo (the thief's Shadow Partner): the attacks it names (`attacks`) come
 * again from the enemy's shadow, after them. The shadow plays the whole
 * attack over, `delayMs` after its last blow lands, at `share` of each hit's
 * damage (rounded, at least 1), drawn dim (`HitDef.shadow`). It's turned
 * round the ring (the indicator's way) by as far as an indicator at
 * `indicatorSpeed` runs in that time less `leadMs`, so the indicator,
 * following on from each blow, gets to its shadow `leadMs` before it lands,
 * clear of the attack: answered in turn.
 * An attack with one hit becomes a pattern of two.
 */
export interface EchoEffect {
  kind: 'echo';
  attacks: string[];
  delayMs: number;
  /** How long before each shadow lands the indicator, following on from its blow, gets to it. */
  leadMs: number;
  indicatorSpeed: number;
  share: number;
}

/** An attack with its shadow's hits after its own: the same attack if the echo doesn't name it. */
export const echoed = (effect: EchoEffect, attack: EnemyAttackDef): EnemyAttackDef => {
  if (!effect.attacks.includes(attack.name)) return attack;
  const windups = attack.hits.map((hit) => hit.windupMs);
  // after its last blow: each shadow lands this much later than its blow
  const later = Math.max(...windups) - Math.min(...windups) + effect.delayMs;
  const turn = (effect.indicatorSpeed * (later - effect.leadMs)) / 1000;
  return {
    ...attack,
    hits: [
      ...attack.hits,
      ...attack.hits.map((hit) => ({
        ...hit,
        offset: hit.offset + turn,
        windupMs: hit.windupMs + later,
        damage: hit.damage > 0 ? Math.max(1, Math.round(hit.damage * effect.share)) : 0,
        shadow: true,
      })),
    ],
  };
};

export const echo: EnemyEffectModule<EchoEffect> = {
  kind: 'echo',
  hone: (effect, _ctx, attack) => echoed(effect, attack),
  check: (effect, where, c) => {
    if (effect.attacks.length === 0) c.fail(`${where}.attacks`, 'needs at least one attack to echo');
    c.positive(`${where}.delayMs`, effect.delayMs);
    c.notNegative(`${where}.leadMs`, effect.leadMs);
    if (effect.leadMs >= effect.delayMs) c.fail(`${where}.leadMs`, `must be under its delayMs (${effect.delayMs}), or a shadow would sit back on the attack`);
    c.positive(`${where}.indicatorSpeed`, effect.indicatorSpeed);
    if (!(effect.share > 0 && effect.share <= 1)) c.fail(`${where}.share`, `must be over 0, at most 1 (is ${effect.share})`);
  },
};
