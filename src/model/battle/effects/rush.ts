import { ANNOUNCE_MS } from '../../../data/battle';
import { randomBetween } from '../random';
import type { EffectContext, EnemyEffectModule } from './types';

/**
 * A rush, started in place of an attack whenever it's off its cooldown:
 * announced as its name, then for `durationMs` attacks come back to back,
 * `gapMs` apart with no rests, announced and wound up `haste` times as
 * long (0.5: twice as fast); then a rest of `restMs`.
 */
export interface RushEffect {
  kind: 'rush';
  cooldownMs: number;
  durationMs: number;
  gapMs: [number, number];
  haste: number;
  restMs: number;
}

/** This technique's rush, if it's under way. */
const mine = ({ enemy, index }: EffectContext) => (enemy.rush?.index === index ? enemy.rush : null);

export const rush: EnemyEffectModule<RushEffect> = {
  kind: 'rush',
  // not while a rush is under way
  blocked: (_effect, { enemy }) => enemy.rush !== null,
  take: (effect, { enemy, index, def }, clock) => {
    const from = clock + ANNOUNCE_MS;
    enemy.rush = { index, at: clock, until: from + effect.durationMs };
    enemy.nextAttackAt = from;
    return [{ kind: 'rush', name: def.name, at: clock, until: enemy.rush.until }];
  },
  announceHaste: (effect, ctx) => (mine(ctx) ? effect.haste : 1),
  // back to back until it's over, then its rest; the gap is the rush's own, not sped up again by it
  pace: (effect, ctx, clock, haste, stagger) => {
    const taken = mine(ctx);
    if (!taken) return false;
    const { enemy } = ctx;
    if (clock < taken.until) {
      enemy.nextAttackAt = clock + randomBetween(enemy.random, effect.gapMs) * (haste / effect.haste) + stagger;
      return true;
    }
    enemy.rush = null;
    enemy.newBurst();
    enemy.nextAttackAt = clock + effect.restMs * (haste / effect.haste) + stagger;
    return true;
  },
  // broken: the rush is over, and the round goes on as usual
  offline: (_effect, ctx) => {
    if (mine(ctx)) ctx.enemy.rush = null;
  },
  shown: (_effect, ctx) => {
    const taken = mine(ctx);
    return taken ? { at: taken.at, between: true } : null;
  },
  check: (effect, where, c) => {
    c.notNegative(`${where}.cooldownMs`, effect.cooldownMs);
    c.positive(`${where}.durationMs`, effect.durationMs);
    c.range(`${where}.gapMs`, effect.gapMs);
    c.positive(`${where}.haste`, effect.haste);
    c.notNegative(`${where}.restMs`, effect.restMs);
  },
};
