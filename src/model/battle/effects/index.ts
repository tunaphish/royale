/**
 * Every enemy effect, one module each (`stance.ts`, `thorns.ts`…): its shape,
 * what it does in a round, how it shows, and its Boot check. A new kind is a
 * module here, a line in `ENEMY_EFFECTS`, and its techniques in
 * `data/enemies/techniques.ts`.
 */
import { armor, type ArmorEffect } from './armor';
import { attack, type AttackEffect } from './attack';
import { curse, type CurseEffect } from './curse';
import { echo, type EchoEffect } from './echo';
import { haste, type HasteEffect } from './haste';
import { hone, type HoneEffect } from './hone';
import { momentum, type MomentumEffect } from './momentum';
import { narrow, type NarrowEffect } from './narrow';
import { plate, type PlateEffect } from './plate';
import { rest, type RestEffect } from './rest';
import { seep, type SeepEffect } from './seep';
import { stance, type StanceEffect } from './stance';
import { thorns, type ThornsEffect } from './thorns';
import { ward, type WardEffect } from './ward';
import { well, type WellEffect } from './well';
import type { EnemyEffectModule } from './types';

export type { Curse, CurseKind } from './curse';
export type { ArmorEffect, AttackEffect, CurseEffect, SeepEffect, EchoEffect, HasteEffect, HoneEffect, MomentumEffect, NarrowEffect, PlateEffect, RestEffect, StanceEffect, ThornsEffect, WardEffect, WellEffect };
export type { Blow, BlowOutcome, Checks, EffectContext, EnemyEffectModule } from './types';

/** What an enemy technique does: one of the effect modules' shapes. */
export type EnemyEffect = ThornsEffect | AttackEffect | HasteEffect | ArmorEffect | StanceEffect | MomentumEffect | NarrowEffect | RestEffect | PlateEffect | HoneEffect | EchoEffect | WellEffect | WardEffect | CurseEffect | SeepEffect;

export const ENEMY_EFFECTS: { [K in EnemyEffect['kind']]: EnemyEffectModule<Extract<EnemyEffect, { kind: K }>> } = {
  thorns,
  attack,
  haste,
  armor,
  stance,
  momentum,
  narrow,
  rest,
  plate,
  hone,
  echo,
  well,
  ward,
  curse,
  seep,
};

/** An effect's module. */
export const effectModule = (effect: EnemyEffect): EnemyEffectModule<EnemyEffect> => ENEMY_EFFECTS[effect.kind] as EnemyEffectModule<EnemyEffect>;

/** Effects that act (the enemy spends its bar on them, in its rotation): the rest are passives, always on. */
export const ACTIVE_EFFECTS = ['attack', 'stance', 'rest'] as const satisfies readonly EnemyEffect['kind'][];

export type ActiveKind = (typeof ACTIVE_EFFECTS)[number];

export const isActiveEffect = (effect: EnemyEffect): boolean => (ACTIVE_EFFECTS as readonly string[]).includes(effect.kind);

/**
 * The order the enemy's defences meet a player's blow: a stance parries it
 * (or a big enough charge breaks the stance and goes on), then plate halves a
 * light one, then armor takes some off. The first to stop it is the last.
 */
export const BLOW_ORDER: readonly EnemyEffect['kind'][] = ['stance', 'plate', 'armor'];
