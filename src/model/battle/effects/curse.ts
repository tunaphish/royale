import { breakBandsAt, placeBand } from './bands';
import type { EnemyEffectModule } from './types';

/**
 * What a curse does to the player while its sigil is up: `leaden`, their ATB
 * bars refill at `refill` of their speed; `jinx`, Block takes off `blockTakes`
 * of what it does; `muddle`, their casts take `channel` times as long.
 */
export type Curse =
  | { kind: 'leaden'; refill: number }
  | { kind: 'jinx'; blockTakes: number }
  | { kind: 'muddle'; channel: number };

export type CurseKind = Curse['kind'];

/**
 * A curse (the witch's): on the player from the start of the HP bar, its
 * sigil on the ring at a random spot, `width` wide, clear of whatever else is
 * there. It's built, like plate: the player's Magic on the sigil lifts it, a
 * replating hit (`EnemyAttackDef.replate`) puts it back somewhere new, and
 * with nothing of hers left up she staggers.
 */
export interface CurseEffect {
  kind: 'curse';
  curse: Curse;
  width: number;
}

export const curse: EnemyEffectModule<CurseEffect> = {
  kind: 'curse',
  start: (effect, _def, random, _zones, others) => {
    const arc = placeBand(random, others, [effect.width, effect.width]);
    return { arcs: arc ? [arc] : [] };
  },
  built: (_effect, { state }) => state.arcs.length,
  refill: (effect, { state }) => (effect.curse.kind === 'leaden' && state.arcs.length > 0 ? effect.curse.refill : 1),
  blockTakes: (effect, { state }) => (effect.curse.kind === 'jinx' && state.arcs.length > 0 ? effect.curse.blockTakes : 1),
  channel: (effect, { state }) => (effect.curse.kind === 'muddle' && state.arcs.length > 0 ? effect.curse.channel : 1),
  sunder: (_effect, { state }, angle) => {
    const { left, broken } = breakBandsAt(state.arcs, angle);
    state.arcs = left;
    return broken;
  },
  replate: (effect, { enemy, state }) => {
    if (state.arcs.length > 0) return null;
    const arc = placeBand(enemy.random, enemy.techniques.flatMap((technique) => technique.arcs), [effect.width, effect.width]);
    if (arc) state.arcs = [arc];
    return arc;
  },
  room: (_effect, { state }) => (state.arcs.length > 0 ? 0 : 1),
  check: (effect, where, c) => {
    c.positive(`${where}.width`, effect.width);
    const { curse } = effect;
    if (curse.kind === 'leaden' && !(curse.refill > 0 && curse.refill < 1)) c.fail(`${where}.curse.refill`, `must be over 0, under 1 (is ${curse.refill})`);
    if (curse.kind === 'jinx' && !(curse.blockTakes >= 0 && curse.blockTakes < 1)) c.fail(`${where}.curse.blockTakes`, `must be 0 or more, under 1 (is ${curse.blockTakes})`);
    if (curse.kind === 'muddle' && !(curse.channel > 1)) c.fail(`${where}.curse.channel`, `must be over 1 (is ${curse.channel})`);
  },
};
