/**
 * The enemy's escalation: a simple timer, and each time it fills the enemy
 * casts the next technique in its script (once the ring is clear). A
 * technique broken by damage to its limb goes offline, to the back of the queue.
 */
import type { EnemyDef, EnemyTechniqueDef, LimbId } from './types';

export interface EnemyTechniqueState {
  online: boolean;
  /** Damage dealt to its limb since it came online; `breakDamage` breaks it. */
  damage: number;
  /** Times it's been broken. */
  broken: number;
  /** A signature attack: when it's off cooldown, in battle time. */
  readyAt: number;
}

export const newEnemyTechniques = (defs: readonly EnemyTechniqueDef[]): EnemyTechniqueState[] =>
  defs.map(() => ({ online: false, damage: 0, broken: 0, readyAt: 0 }));

/** The techniques waiting to be cast, by index, next first: the script's order to start with. */
export const newCastQueue = (defs: readonly EnemyTechniqueDef[]): number[] => defs.map((_, i) => i);

/** A cast ends: the technique is online. */
export const bringOnline = (states: EnemyTechniqueState[], i: number): void => {
  states[i].online = true;
  states[i].damage = 0;
  // a signature attack is ready the moment it's cast
  states[i].readyAt = 0;
};

/** Whether an online ward covers `limb`. */
export const isWarded = (defs: readonly EnemyTechniqueDef[], states: readonly EnemyTechniqueState[], limb: LimbId): boolean =>
  defs.some((def, i) => states[i].online && def.effect.kind === 'ward' && def.effect.limbs.includes(limb));

/**
 * Damage dealt to a limb, counted toward breaking its technique if that's
 * online (a sunder counts it several times over: pass that as `damage`). A
 * broken technique goes offline and to the back of `queue`. Returns the index
 * of the technique it broke, or -1.
 */
export const damageLimb = (
  defs: readonly EnemyTechniqueDef[],
  states: EnemyTechniqueState[],
  queue: number[],
  limb: LimbId,
  damage: number,
): number => {
  const i = defs.findIndex((def) => def.limb === limb);
  if (i < 0 || !states[i].online) return -1;
  const state = states[i];
  state.damage += damage;
  if (state.damage < defs[i].breakDamage) return -1;
  state.online = false;
  state.damage = 0;
  state.broken += 1;
  queue.push(i);
  return i;
};

/** The first online signature attack that's off cooldown: the enemy's next attack, ahead of its rotation. -1 if none. */
export const readySignature = (enemy: EnemyDef, states: readonly EnemyTechniqueState[], clock: number): number =>
  enemy.techniques.findIndex((def, i) => states[i].online && def.effect.kind === 'attack' && clock >= states[i].readyAt);

/** How long until a signature attack is off cooldown, as a fraction of its cooldown (0 when ready, or not a signature). */
export const signatureCooldown = (def: EnemyTechniqueDef, state: EnemyTechniqueState, clock: number): number =>
  def.effect.kind === 'attack' && state.online ? Math.max(0, state.readyAt - clock) / def.effect.cooldownMs : 0;

/** How long wind-ups and rests take, as a multiple: every online haste, multiplied together. */
export const hasteOf = (enemy: EnemyDef, states: readonly EnemyTechniqueState[]): number =>
  enemy.techniques.reduce((m, def, i) => (states[i].online && def.effect.kind === 'haste' ? m * def.effect.multiplier : m), 1);

/** Damage a second the player takes while holding the action button, from every online thorns. */
export const thornsOf = (enemy: EnemyDef, states: readonly EnemyTechniqueState[]): number =>
  enemy.techniques.reduce((sum, def, i) => (states[i].online && def.effect.kind === 'thorns' ? sum + def.effect.damagePerSecond : sum), 0);
