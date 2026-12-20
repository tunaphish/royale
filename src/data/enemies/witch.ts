import type { EnemyDef } from '../../model/battle/types';

/**
 * The witch: curses. Her hits are light but hard to answer: two evade checks
 * that want opposite timing (Pinprick caught late, as the indicator gets
 * there; Wisp caught early, on its one pass) and a small cast (Evil Eye,
 * struck in a short window). An attack that carries a curse puts its sigil on
 * the ring where it lands, and the curse is on the player until Sunder lifts
 * it. **Hexed Touch** is her passive: blocking doesn't keep a curse off, only
 * evading does (casts go through blocks anyway). Each round one more attack
 * curses: Pinprick from the start (Leaden: the bar refills slower), Evil Eye
 * before round 2 (Sealed: the slot used last can't go on the button), Wisp
 * before round 3 (Jinx: blocking drains twice as fast).
 */
export const WITCH: EnemyDef = {
  name: 'Witch',
  character: 'witch',
  story: 'battle-witch',
  background: 'library',
  health: 50,
  rounds: 3,
  pose: 'witch-2',
  music: 'knight',
  techniques: ['hexed-touch', 'leaden'],
  behavior: {
    openingMs: [2000, 3000],
    // her hits are light, so she's busy: two actions a burst, a short breath between bursts
    pacing: { actions: [2, 2], gapMs: [1000, 1400], restMs: [3500, 4500] },
    rotation: [
      // a late evade: narrow, just ahead of the indicator's reach; it gets in only in the hit's last 0.1s (0.8–0.9s,
      // at 160°/s). Blocking it is a fifth of a bar: cheap, but Hexed Touch curses through it
      { attack: { name: 'Pinprick', aim: 'indicator', hits: [{ offset: 136, width: 16, windupMs: 900, damage: 5 }] } },
      // an early evade: the indicator passes through it 0.5–0.625s in and is gone a lap before it lands at 1.6s,
      // so a missed pass leaves only blocking
      { attack: { name: 'Wisp', aim: 'indicator', hits: [{ offset: 90, width: 20, windupMs: 1600, damage: 6 }] } },
      // a strike check, small: the indicator passes through it 0.8–0.925s in; it lands at 1.2s
      { attack: { name: 'Evil Eye', aim: 'indicator', cast: true, hits: [{ offset: 138, width: 20, windupMs: 1200, damage: 6 }] } },
    ],
    // a set progression: one more attack curses each round
    picks: { pool: [], rounds: { 2: { add: 'sealed' }, 3: { add: 'jinx' } } },
  },
};
