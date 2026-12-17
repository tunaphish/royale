/**
 * Every enemy effect, one module each (`ward.ts`, `stance.ts`…): its shape,
 * what it does in a round, how it shows, and its Boot check. A new kind is a
 * module here, a line in `ENEMY_EFFECTS`, and its techniques in
 * `data/enemies/techniques.ts`.
 */
import { armor, type ArmorEffect } from './armor';
import { attack, type AttackEffect } from './attack';
import { haste, type HasteEffect } from './haste';
import { momentum, type MomentumEffect } from './momentum';
import { narrow, type NarrowEffect } from './narrow';
import { read, type ReadEffect } from './read';
import { rest, type RestEffect } from './rest';
import { rush, type RushEffect } from './rush';
import { stance, type StanceEffect } from './stance';
import { thorns, type ThornsEffect } from './thorns';
import type { EnemyEffectModule } from './types';
import { ward, type WardEffect } from './ward';

export type { ArmorEffect, AttackEffect, HasteEffect, MomentumEffect, NarrowEffect, ReadEffect, RestEffect, RushEffect, StanceEffect, ThornsEffect, WardEffect };
export type { Blow, BlowOutcome, Checks, EffectContext, EnemyEffectModule } from './types';

/** What an enemy technique does while it's online: one of the effect modules' shapes. */
export type EnemyEffect = WardEffect | ThornsEffect | AttackEffect | HasteEffect | ArmorEffect | StanceEffect | MomentumEffect | NarrowEffect | ReadEffect | RushEffect | RestEffect;

export const ENEMY_EFFECTS: { [K in EnemyEffect['kind']]: EnemyEffectModule<Extract<EnemyEffect, { kind: K }>> } = {
  ward,
  thorns,
  attack,
  haste,
  armor,
  stance,
  momentum,
  narrow,
  read,
  rush,
  rest,
};

/** An effect's module. */
export const effectModule = (effect: EnemyEffect): EnemyEffectModule<EnemyEffect> => ENEMY_EFFECTS[effect.kind] as EnemyEffectModule<EnemyEffect>;

/** Effects that act (on their own cooldowns, taken in the enemy's `priority`): the rest are passives, always on while their limb holds. */
export const ACTIVE_EFFECTS = ['attack', 'stance', 'rest', 'rush'] as const satisfies readonly EnemyEffect['kind'][];

export type ActiveKind = (typeof ACTIVE_EFFECTS)[number];

export const isActiveEffect = (effect: EnemyEffect): boolean => (ACTIVE_EFFECTS as readonly string[]).includes(effect.kind);

/**
 * The order the enemy's defences meet a player's blow: a stance parries it
 * (or a big enough charge breaks the stance and goes on), a read catches
 * it, a ward stops it, armor takes some off. The first to stop it is the last.
 */
export const BLOW_ORDER: readonly EnemyEffect['kind'][] = ['stance', 'read', 'ward', 'armor'];
