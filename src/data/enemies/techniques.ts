/**
 * Enemy techniques: one table for every enemy, so a signature technique and a
 * shared one are both referenced by ID from the enemies' files. Shapes:
 * `EnemyTechniqueDef` in `model/battle/types.ts`.
 */
import type { EnemyTechniqueDef } from '../../model/battle/types';

/**
 * Every enemy technique, by ID, signature and shared alike: each enemy opens
 * with some (`EnemyDef.techniques`, in its own file) and picks another from
 * all of these between rounds; it fields everything it owns, every round
 * (enemies have no mana). Actives (signature
 * attacks, stances, rests) are in its rotation, with no cooldowns; passives
 * are always on.
 */
export const ENEMY_TECHNIQUES: Record<string, EnemyTechniqueDef> = {
  // ---- signature attacks: in the rotation, with the enemy's plain attacks
  lunge: {
    // the knight's, testing positioning: the far side of the ring, with time to sprint there (and jab on the way)
    name: 'Lunge', icon: '🏹',
    description: 'A thrust at the far side of the ring, with time to get there.',
    counters: ['evade'],
    effect: { kind: 'attack', attack: { name: 'Lunge', aim: 'away', hits: [{ offset: 0, width: 28, windupMs: 2600, damage: 12 }] } },
  },
  'twin-cut': {
    // the knight's, testing budgeting and timing: two cuts on one arc, half a second apart; two evades, or one and a hurt
    name: 'Twin Cut', icon: '✂️',
    description: 'Two cuts on the same arc, half a second apart.',
    counters: ['evade', 'parry'],
    effect: {
      kind: 'attack',
      attack: { name: 'Twin Cut', hits: [{ offset: 0, width: 28, windupMs: 2000, damage: 8 }, { offset: 0, width: 28, windupMs: 2500, damage: 8 }] },
    },
  },
  'crossing-strikes': {
    // the knight's, testing Block: two blows on opposite sides, landing together. Only one can be evaded
    name: 'Crossing Strikes', icon: '❌',
    description: 'Two blows on opposite sides of the ring, landing together.',
    counters: ['evade', 'parry'],
    effect: {
      kind: 'attack',
      attack: { name: 'Crossing Strikes', hits: [{ offset: 0, width: 30, windupMs: 2600, damage: 14 }, { offset: 180, width: 30, windupMs: 2600, damage: 14 }] },
    },
  },
  'hundred-cuts': {
    // the thief's: three quick cuts in a run along one stretch of the ring, each a little later
    name: 'Hundred Cuts', icon: '🗡️',
    description: 'Three quick cuts in a run along the ring.',
    counters: ['parry', 'evade', 'deathblow'],
    effect: {
      kind: 'attack',
      attack: {
        name: 'Hundred Cuts',
        hits: [
          { offset: 0, width: 20, windupMs: 2600, damage: 7 },
          { offset: 30, width: 20, windupMs: 3100, damage: 7 },
          { offset: 60, width: 20, windupMs: 3600, damage: 7 },
        ],
      },
    },
  },
  'thousand-cuts': {
    // Hundred Cuts grown: five cuts in a longer run. The thief adds it and drops Hundred Cuts
    name: 'Thousand Cuts', icon: '⚔️',
    description: 'Five quick cuts in a run along the ring.',
    counters: ['parry', 'evade', 'deathblow'],
    effect: {
      kind: 'attack',
      attack: {
        name: 'Thousand Cuts',
        hits: [
          { offset: 0, width: 20, windupMs: 2600, damage: 7 },
          { offset: 25, width: 20, windupMs: 3000, damage: 7 },
          { offset: 50, width: 20, windupMs: 3400, damage: 7 },
          { offset: 75, width: 20, windupMs: 3800, damage: 7 },
          { offset: 100, width: 20, windupMs: 4200, damage: 7 },
        ],
      },
    },
  },
  'crescent-cleave': {
    // a big one: 30 in one arc
    name: 'Crescent Cleave', icon: '🌙',
    description: 'One huge, slow blow.',
    counters: ['flurry', 'triple-strike'],
    effect: {
      kind: 'attack',
      attack: { name: 'Crescent Cleave', hits: [{ offset: 0, width: 40, windupMs: 3000, damage: 30 }] },
    },
  },
  oathblade: {
    // the knight's: super armor. Taps and charges into it go through at half damage
    // and it still lands: evade it, parry it, or block it
    name: 'Oathblade', icon: '⚔️',
    description: 'A heavy blow with super armor: light blows and charges go through at half damage and it still lands. Evade, parry or block it.',
    counters: ['charge', 'triple-strike', 'flurry'],
    effect: {
      kind: 'attack',
      attack: { name: 'Oathblade', superArmor: 0.5, hits: [{ offset: 0, width: 36, windupMs: 2800, damage: 24 }] },
    },
  },
  'swallow-return': {
    // Rena's: a cut that turns back like a swallow: 1.6s in it jumps to the other side of the ring and lands
    // 1s later. Untouchable until it turns: wait for it, then evade, parry or block
    name: 'Swallow Return', icon: '🐦',
    description: "A cut that jumps to the other side of the ring partway through. You can't touch it until it turns.",
    counters: ['parry', 'sweep'],
    effect: {
      kind: 'attack',
      attack: { name: 'Swallow Return', turn: { afterMs: 1600, by: 180 }, hits: [{ offset: 0, width: 28, windupMs: 2600, damage: 18 }] },
    },
  },
  iai: {
    // Rena's quick draw: sheathed, hidden until its last 0.7s, landing 3s after it's on the ring. Its crit zone
    // is three times as wide: a crit evade (or parry) cuts it off clean and staggers her 2.5s
    name: 'Iai: Severing Draw', icon: '🌸',
    description: 'A draw hidden until its last moments. Its crit zone is wide: a crit evade or parry cuts it off and staggers her.',
    counters: ['evade', 'parry', 'sweep'],
    effect: {
      kind: 'attack',
      attack: { name: 'Severing Draw', hiddenMs: 2300, staggerMs: 2500, hits: [{ offset: 0, width: 30, windupMs: 3000, damage: 28, critWidth: 9 }] },
    },
  },
  maul: {
    // the beast's: one wide, heavy swipe
    name: 'Maul', icon: '🐾',
    description: 'One wide, heavy swipe.',
    counters: ['flurry', 'triple-strike'],
    effect: {
      kind: 'attack',
      attack: { name: 'Maul', hits: [{ offset: 0, width: 44, windupMs: 3200, damage: 18 }] },
    },
  },

  // ---- other actives: a heal and a stance
  vigil: {
    // the knight's counter stance: blows on her one small opening are parried and struck back at, fast; wait
    // it out, or break it with a full Charge
    name: 'Vigil', icon: '👁️',
    description: 'A stance: for a while, every blow on her is parried and struck back at. Wait it out, or break it with a full Charge.',
    counters: ['flurry', 'triple-strike'],
    effect: {
      kind: 'stance',
      durationMs: 3000,
      breakCharge: 1,
      counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] },
     
    },
  },
  'tea-time': {
    // Rena pours a cup: a slow mark on the ring that does no damage. Answer it, or she drinks and
    // heals 14. Guarding doesn't stop it
    name: 'Tea Time', icon: '🍵',
    description: "Pours a cup of tea: a slow mark on the ring. Evade or parry it, or she drinks it and heals. Guarding won't stop it.",
    counters: ['riposte', 'charge'],
    effect: { kind: 'attack', attack: { name: 'Tea Time', heal: 14, aim: 'away', hits: [{ offset: 0, width: 30, windupMs: 3000, damage: 0 }] } },
  },


  // ---- passives: always on
  'bramble-skin': {
    // thorns on two stretches of the ring, 30–60° each: holding the button over them hurts a lot
    name: 'Bramble Skin', icon: '🌿',
    description: 'Thorns on two stretches of the ring: holding the button over them hurts a lot.',
    counters: ['charge', 'riposte'],
    effect: { kind: 'thorns', damagePerSecond: 24, bands: 2, width: [30, 60] },
  },
  'plate-armor': {
    // two stretches of the ring, 40–70° each, placed anew each round: a blow that comes down there does 3 less
    name: 'Plate Armor', icon: '🛡️',
    description: 'Armor on two stretches of the ring: blows that come down there do less.',
    counters: ['flurry', 'triple-strike'],
    effect: { kind: 'armor', reduction: 3, bands: 2, width: [40, 70] },
  },
  momentum: {
    // every blow not cancelled speeds it up 10%, up to 3; cancelling one of its attacks resets it
    name: 'Momentum', icon: '🔥',
    description: 'Every blow that gets through speeds it up, up to 3 times. Cancelling one of its attacks resets it.',
    counters: ['riposte', 'iron-skin'],
    effect: { kind: 'momentum', perStack: 0.1, maxStacks: 3 },
  },
  quickstep: {
    // everything a little faster
    name: 'Quickstep', icon: '💨',
    description: 'Everything it does is 15% quicker.',
    counters: ['parry', 'riposte'],
    effect: { kind: 'haste', multiplier: 0.85 },
  },
  'razor-edge': {
    // the thief's: every hit of hers 40% narrower, so there's less room to answer it (guards don't care)
    name: 'Razor Edge', icon: '🔪',
    description: 'Her blows are much narrower on the ring: harder to evade or parry.',
    counters: ['parry', 'evade', 'triple-strike'],
    effect: { kind: 'narrow', multiplier: 0.6 },
  },
  bristle: {
    // the beast's thorns, lighter than Bramble Skin's but wider
    name: 'Bristle', icon: '🌵',
    description: 'Thorns on two wide stretches of the ring: holding the button over them hurts.',
    counters: ['charge', 'riposte'],
    effect: { kind: 'thorns', damagePerSecond: 16, bands: 2, width: [40, 80] },
  },
};
