import type { Arc } from '../ring';
import type { EnemyAttackDef } from '../types';
import { breakBandsAt } from './bands';
import type { EnemyEffectModule } from './types';

/**
 * What a curse does to the player while its sigil is up: `leaden`, their ATB
 * bar refills at `refill` of its speed; `jinx`, blocking drains `blockDrain`
 * times as fast; `sealed`, the slot they used last (not a spell's) is sealed:
 * it can't go on the button.
 */
export type Curse =
  | { kind: 'leaden'; refill: number }
  | { kind: 'jinx'; blockDrain: number }
  | { kind: 'sealed' };

export type CurseKind = Curse['kind'];

/**
 * A curse (the witch's): the enemy's `attacks`, by name, carry it. One of
 * their hits that lands and hurts (or is blocked, with `seep`) puts a sigil
 * on the ring where it landed, `width` wide, and the curse is on the player
 * while it's up. One sigil a curse: a new one moves it. The player's Sunder
 * on the sigil lifts it, for the round (until another hit puts it back).
 */
export interface CurseEffect {
  kind: 'curse';
  curse: Curse;
  attacks: string[];
  width: number;
}

/** An attack with its hits carrying `effect`'s curse, if it's one of its attacks: else the same attack. */
export const cursed = (effect: CurseEffect, attack: EnemyAttackDef): EnemyAttackDef =>
  effect.attacks.includes(attack.name) ? { ...attack, hits: attack.hits.map((hit) => ({ ...hit, curse: effect.curse.kind })) } : attack;

/** Whether its sigil is on the ring: the curse is on. */
const up = (arcs: Arc[]): boolean => arcs.length > 0;

export const curse: EnemyEffectModule<CurseEffect> = {
  kind: 'curse',
  hone: (effect, _ctx, attack) => cursed(effect, attack),
  sigil: (effect, { state }, kind, angle) => {
    if (effect.curse.kind !== kind) return null;
    const arc = { angle, width: effect.width };
    state.arcs = [arc];
    return arc;
  },
  refill: (effect, { state }) => (effect.curse.kind === 'leaden' && up(state.arcs) ? effect.curse.refill : 1),
  blockDrain: (effect, { state }) => (effect.curse.kind === 'jinx' && up(state.arcs) ? effect.curse.blockDrain : 1),
  seals: (effect, { state }) => effect.curse.kind === 'sealed' && up(state.arcs),
  sunder: (_effect, { state }, angle) => {
    const { left, broken } = breakBandsAt(state.arcs, angle);
    state.arcs = left;
    return broken;
  },
  check: (effect, where, c) => {
    if (effect.attacks.length === 0) c.fail(`${where}.attacks`, 'needs at least one attack to curse');
    c.positive(`${where}.width`, effect.width);
    const { curse } = effect;
    if (curse.kind === 'leaden' && !(curse.refill > 0 && curse.refill < 1)) c.fail(`${where}.curse.refill`, `must be over 0, under 1 (is ${curse.refill})`);
    if (curse.kind === 'jinx' && !(curse.blockDrain > 1)) c.fail(`${where}.curse.blockDrain`, `must be over 1 (is ${curse.blockDrain})`);
  },
};
