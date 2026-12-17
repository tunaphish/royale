import { ANNOUNCE_MS } from '../../../data/battle';
import type { EffectContext, EnemyEffectModule } from './types';

/**
 * A rest, taken in place of an attack whenever it's off its cooldown:
 * announced, then for `durationMs` the enemy doesn't attack and heals
 * `healPerSecond`, up to `maxHeal` a rest. A blow that lands ends it: the
 * enemy is flustered, its next attack `flusterMs` later.
 */
export interface RestEffect {
  kind: 'rest';
  cooldownMs: number;
  durationMs: number;
  healPerSecond: number;
  maxHeal: number;
  flusterMs: number;
}

/** This technique's rest, if it's the one taken. */
const mine = ({ enemy, index }: EffectContext) => (enemy.rest?.index === index ? enemy.rest : null);

export const rest: EnemyEffectModule<RestEffect> = {
  kind: 'rest',
  take: (effect, { enemy, index, def }, clock) => {
    const from = clock + ANNOUNCE_MS;
    enemy.rest = { index, at: clock, from, until: from + effect.durationMs, healed: 0 };
    return [{ kind: 'rest', name: def.name, from, until: enemy.rest.until }];
  },
  hold: (effect, ctx, clock, ms) => {
    const taken = mine(ctx);
    if (!taken) return null;
    const { enemy } = ctx;
    // healing while it rests, up to its most a rest (and its health)
    if (clock > taken.from) {
      const heal = Math.min(effect.healPerSecond * (Math.min(ms, clock - taken.from) / 1000), effect.maxHeal - taken.healed, enemy.def.health - enemy.health);
      if (heal > 0) {
        enemy.health += heal;
        taken.healed += heal;
      }
    }
    if (clock < taken.until) return [];
    enemy.rest = null;
    enemy.attackOver(clock);
    return [{ kind: 'rest-end', name: ctx.def.name, interrupted: false, healed: taken.healed }];
  },
  // a blow that lands once it's begun ends it, and flusters the enemy
  afterStrike: (effect, ctx, clock) => {
    const taken = mine(ctx);
    if (!taken || clock < taken.from) return [];
    ctx.enemy.rest = null;
    ctx.enemy.staggerFor(effect.flusterMs);
    ctx.enemy.attackOver(clock);
    return [{ kind: 'rest-end', name: ctx.def.name, interrupted: true, healed: taken.healed }];
  },
  // broken: the rest is over, and the round goes on as usual
  offline: (_effect, ctx) => {
    if (mine(ctx)) ctx.enemy.rest = null;
  },
  shown: (_effect, ctx) => {
    const taken = mine(ctx);
    return taken ? { at: taken.at, between: false } : null;
  },
  check: (effect, where, c) => {
    c.notNegative(`${where}.cooldownMs`, effect.cooldownMs);
    c.positive(`${where}.durationMs`, effect.durationMs);
    c.notNegative(`${where}.healPerSecond`, effect.healPerSecond);
    c.notNegative(`${where}.maxHeal`, effect.maxHeal);
    c.notNegative(`${where}.flusterMs`, effect.flusterMs);
  },
};
