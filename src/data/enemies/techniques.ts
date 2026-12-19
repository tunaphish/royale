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
  'trinity-edge': {
    // the knight's, added before round 3: her three answers in one pattern, in the order they land. A jab just behind
    // the indicator, out of reach (block it, 1.24s after the arcs start out); a cut ahead that the indicator reaches
    // just after (evade it, 1.41–1.59s in, before it lands at 1.75s); a sigil the indicator passes through last
    // (strike it, 2.13–2.27s in, before it lands at 2.5s). Times at 160°/s, from when the arcs start out
    name: 'Trinity Edge', icon: '🔺',
    description: 'A jab, a cut and a sigil, one after another: block, evade, strike.',
    effect: {
      kind: 'attack',
      attack: {
        name: 'Trinity Edge',
        aim: 'indicator',
        hits: [
          { offset: -45, width: 14, windupMs: 750, damage: 6 },
          { offset: 240, width: 28, windupMs: 1260, damage: 12 },
          { offset: 352, width: 22, windupMs: 2010, damage: 12, cast: true },
        ],
      },
    },
  },
  'hundred-cuts': {
    // the thief's: three quick cuts in a run along one stretch of the ring, each a little later
    name: 'Hundred Cuts', icon: '🗡️',
    description: 'Three quick cuts in a run along the ring.',
    counters: ['parry', 'deathblow'],
    effect: {
      kind: 'attack',
      attack: {
        name: 'Hundred Cuts',
        hits: [
          { offset: 0, width: 20, windupMs: 1950, damage: 11 },
          { offset: 30, width: 20, windupMs: 2325, damage: 11 },
          { offset: 60, width: 20, windupMs: 2700, damage: 11 },
        ],
      },
    },
  },
  'thousand-cuts': {
    // Hundred Cuts grown: five cuts in a longer run. The thief adds it and drops Hundred Cuts
    name: 'Thousand Cuts', icon: '⚔️',
    description: 'Five quick cuts in a run along the ring.',
    counters: ['parry', 'deathblow'],
    effect: {
      kind: 'attack',
      attack: {
        name: 'Thousand Cuts',
        hits: [
          { offset: 0, width: 20, windupMs: 1950, damage: 11 },
          { offset: 25, width: 20, windupMs: 2250, damage: 11 },
          { offset: 50, width: 20, windupMs: 2550, damage: 11 },
          { offset: 75, width: 20, windupMs: 2850, damage: 11 },
          { offset: 100, width: 20, windupMs: 3150, damage: 11 },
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
      attack: { name: 'Crescent Cleave', hits: [{ offset: 0, width: 40, windupMs: 2250, damage: 45 }] },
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
      attack: { name: 'Oathblade', superArmor: 0.5, hits: [{ offset: 0, width: 36, windupMs: 2100, damage: 36 }] },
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
      attack: { name: 'Swallow Return', turn: { afterMs: 1200, by: 180 }, hits: [{ offset: 0, width: 28, windupMs: 1950, damage: 27 }] },
    },
  },
  iai: {
    // Rena's quick draw: sheathed, hidden until its last 0.7s, landing 3s after it's on the ring. Its crit zone
    // is three times as wide: a crit evade (or parry) cuts it off clean and staggers her 2.5s
    name: 'Iai: Severing Draw', icon: '🌸',
    description: 'A draw hidden until its last moments. Its crit zone is wide: a crit evade or parry cuts it off and staggers her.',
    counters: ['parry', 'sweep'],
    effect: {
      kind: 'attack',
      attack: { name: 'Severing Draw', hiddenMs: 1725, staggerMs: 2500, hits: [{ offset: 0, width: 30, windupMs: 2250, damage: 42, critWidth: 9 }] },
    },
  },
  maul: {
    // the beast's: one wide, heavy swipe
    name: 'Maul', icon: '🐾',
    description: 'One wide, heavy swipe.',
    counters: ['flurry', 'triple-strike'],
    effect: {
      kind: 'attack',
      attack: { name: 'Maul', hits: [{ offset: 0, width: 44, windupMs: 2400, damage: 27 }] },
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
      counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 675, damage: 18 }] },
     
    },
  },
  'tea-time': {
    // Rena pours a cup: a slow mark on the ring that does no damage. Answer it, or she drinks and
    // heals 14. Guarding doesn't stop it
    name: 'Tea Time', icon: '🍵',
    description: "Pours a cup of tea: a slow mark on the ring. Evade or parry it, or she drinks it and heals. Guarding won't stop it.",
    counters: ['riposte', 'charge'],
    effect: { kind: 'attack', attack: { name: 'Tea Time', heal: 14, aim: 'away', hits: [{ offset: -120, width: 30, windupMs: 2250, damage: 0 }] } },
  },


  // ---- passives: always on
  'bramble-skin': {
    // thorns on two stretches of the ring, 30–60° each: holding the button over them hurts a lot
    name: 'Bramble Skin', icon: '🌿',
    description: 'Thorns on two stretches of the ring: holding the button over them hurts a lot.',
    counters: ['charge', 'riposte'],
    effect: { kind: 'thorns', damagePerSecond: 36, bands: 2, width: [30, 60] },
  },
  'half-plate': {
    // the knight's: two of her zones plated, opposite each other (one pair or the other, each round). Light blows
    // (under 20) do half there; heavy ones (a near-full charge, Deathblow) go through whole. The open zones take everything
    name: 'Half-Plate', icon: '🛡️',
    description: 'Two of her zones are plated: light blows there do half. Heavy blows go through.',
    effect: { kind: 'plate', sets: [[0, 2], [1, 3]], heavyFrom: 20, takes: 0.5 },
  },
  sharpened: {
    // the knight's, added before round 2: each of her plain attacks harder in its own way. Grip Jab lands sooner
    // (0.975s → 0.75s); Longsword Cut becomes two cuts on a 0.45s beat, each placed like the baseline (the indicator
    // gets into each in its last 0.15s, 1.72s and 2.17s after the arcs start out): two late evades in rhythm, or a
    // block through both; Sigil Flare's arc narrows (28° → 18°: a shorter window to strike it)
    name: 'Sharpened', icon: '🗡️',
    description: 'Her jab lands sooner, her cut comes twice, her sigil narrows.',
    effect: {
      kind: 'hone',
      attacks: {
        'Grip Jab': { windupMs: 750 },
        'Longsword Cut': {
          hits: [
            { offset: 289, width: 28, windupMs: 1500, damage: 12 },
            { offset: 1, width: 28, windupMs: 1950, damage: 12 },
          ],
        },
        'Sigil Flare': { width: 18 },
      },
    },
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
    counters: ['parry', 'triple-strike'],
    effect: { kind: 'narrow', multiplier: 0.6 },
  },
  bristle: {
    // the beast's thorns, lighter than Bramble Skin's but wider
    name: 'Bristle', icon: '🌵',
    description: 'Thorns on two wide stretches of the ring: holding the button over them hurts.',
    counters: ['charge', 'riposte'],
    effect: { kind: 'thorns', damagePerSecond: 24, bands: 2, width: [40, 80] },
  },
};
