import { ANNOUNCE_MS } from '../../../data/battle';
import type { EnemyEvent } from '../enemy';
import type { EnemyAttackDef } from '../types';
import type { EffectContext, EnemyEffectModule } from './types';

/**
 * A counter stance, used as soon as it's off its cooldown (from its last
 * use), in place of an attack: announced, then held for `durationMs`. Every
 * blow that would land on a limb meanwhile is parried, no damage, and the
 * enemy strikes back with `counter` where it landed (its hits' offsets are
 * from there; one counter on the ring at a time). A charge let go at
 * `breakCharge` or more (0 to 1) breaks the stance and lands.
 */
export interface StanceEffect {
  kind: 'stance';
  durationMs: number;
  cooldownMs: number;
  breakCharge: number;
  counter: EnemyAttackDef;
}

/** This technique's stance, if it's the one taken. */
const mine = ({ enemy, index }: EffectContext) => (enemy.stance?.index === index ? enemy.stance : null);

/** The stance ends early (a charge, or its technique broken): the round goes on as after an attack. */
const breakStance = (ctx: EffectContext, clock: number): EnemyEvent[] => {
  if (!mine(ctx)) return [];
  ctx.enemy.stance = null;
  ctx.enemy.attackOver(clock);
  return [{ kind: 'stance-end', name: ctx.def.name, broken: true }];
};

export const stance: EnemyEffectModule<StanceEffect> = {
  kind: 'stance',
  take: (effect, { enemy, index, def }, clock) => {
    const from = clock + ANNOUNCE_MS;
    enemy.stance = { index, at: clock, from, until: from + effect.durationMs };
    return [{ kind: 'stance', name: def.name, from, until: enemy.stance.until }];
  },
  hold: (_effect, ctx, clock) => {
    const taken = mine(ctx);
    if (!taken) return null;
    if (clock < taken.until) return [];
    ctx.enemy.stance = null;
    ctx.enemy.attackOver(clock);
    return [{ kind: 'stance-end', name: ctx.def.name, broken: false }];
  },
  onBlow: (effect, ctx, blow) => {
    if (!mine(ctx) || blow.clock < ctx.enemy.stance!.from) return null;
    if (blow.charged && blow.built >= effect.breakCharge) return { events: breakStance(ctx, blow.clock) };
    const events: EnemyEvent[] = [{ kind: 'parried', limb: blow.limb, arc: blow.arc }];
    // one counter on the ring at a time, struck back where the blow landed
    if (!blow.counterOnRing) events.push({ kind: 'hits', hits: ctx.enemy.hitsOf(effect.counter, blow.arc.angle, true) });
    return { events, stop: true };
  },
  afterBreak: (_effect, ctx, clock) => breakStance(ctx, clock),
  shown: (_effect, ctx) => {
    const taken = mine(ctx);
    return taken ? { at: taken.at, between: false } : null;
  },
  check: (effect, where, c) => {
    c.positive(`${where}.durationMs`, effect.durationMs);
    c.notNegative(`${where}.cooldownMs`, effect.cooldownMs);
    if (!(effect.breakCharge >= 0 && effect.breakCharge <= 1)) c.fail(`${where}.breakCharge`, `must be 0 to 1 (is ${effect.breakCharge})`);
    c.attack(`${where} counter "${effect.counter.name}"`, effect.counter);
  },
};
