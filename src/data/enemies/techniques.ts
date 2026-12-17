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
 * attacks, stances, rests, rushes) act on their own cooldowns, one per limb;
 * passives are always on. Every technique on a limb breaks together.
 */
export const ENEMY_TECHNIQUES: Record<string, EnemyTechniqueDef> = {
  // ---- signature attacks: used whenever they're off cooldown, woven into the rotation
  'hundred-cuts': {
    // the thief's: three quick cuts in a run along one stretch of the ring, each a little later
    name: 'Hundred Cuts', limb: 'left-leg', icon: '🗡️', breakDamage: 24,
    description: 'Three quick cuts in a run along the ring.',
    counters: ['parry', 'evade', 'deathblow'],
    effect: {
      kind: 'attack',
      cooldownMs: 8000,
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
    // Hundred Cuts grown: five cuts in a longer run. On the same limb, so picking it replaces Hundred Cuts
    name: 'Thousand Cuts', limb: 'left-leg', icon: '⚔️', breakDamage: 24,
    description: 'Five quick cuts in a run along the ring.',
    counters: ['parry', 'evade', 'deathblow'],
    effect: {
      kind: 'attack',
      cooldownMs: 8000,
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
    // the thief's big one: 30 in one arc
    name: 'Crescent Cleave', limb: 'right-arm', icon: '🌙', breakDamage: 30,
    description: 'One huge, slow blow.',
    counters: ['flurry', 'triple-strike'],
    effect: {
      kind: 'attack',
      cooldownMs: 10000,
      attack: { name: 'Crescent Cleave', hits: [{ offset: 0, width: 40, windupMs: 3000, damage: 30 }] },
    },
  },
  oathblade: {
    // the knight's: super armor. Taps and charges into it don't clash, they go through at half damage
    // and it still lands: evade it, parry it, or shield it
    name: 'Oathblade', limb: 'right-arm', icon: '⚔️', breakDamage: 30,
    description: 'A heavy blow with super armor: light blows and charges go through at half damage and it still lands. Evade, parry or shield it.',
    counters: ['charge', 'sunder', 'triple-strike', 'flurry'],
    effect: {
      kind: 'attack',
      cooldownMs: 11000,
      attack: { name: 'Oathblade', superArmor: 0.5, hits: [{ offset: 0, width: 36, windupMs: 2800, damage: 24 }] },
    },
  },
  'swallow-return': {
    // Rena's: a cut that turns back like a swallow: on one limb, then 1.6s in it jumps to the other side of the
    // ring and lands 1s later. Untouchable until it turns: wait for it, then clash, evade or block
    name: 'Swallow Return', limb: 'left-arm', icon: '🐦', breakDamage: 24,
    description: "A cut that jumps to the other side of the ring partway through. You can't touch it until it turns.",
    counters: ['parry', 'sweep'],
    effect: {
      kind: 'attack',
      cooldownMs: 9000,
      attack: { name: 'Swallow Return', turn: { afterMs: 1600, by: 180 }, hits: [{ offset: 0, width: 28, windupMs: 2600, damage: 18 }] },
    },
  },
  iai: {
    // Rena's quick draw: sheathed, hidden until its last 0.7s, landing 3s after it's on the ring. Its crit zone
    // is three times as wide: a crit clash (or evade) cuts it off clean and staggers her 2.5s
    name: 'Iai: Severing Draw', limb: 'right-arm', icon: '🌸', breakDamage: 30,
    description: 'A draw hidden until its last moments. Its crit zone is wide: a crit clash or evade cuts it off and staggers her.',
    counters: ['evade', 'parry', 'sweep'],
    effect: {
      kind: 'attack',
      cooldownMs: 14000,
      attack: { name: 'Severing Draw', hiddenMs: 2300, staggerMs: 2500, hits: [{ offset: 0, width: 30, windupMs: 3000, damage: 28, critWidth: 9 }] },
    },
  },
  maul: {
    // the beast's: one wide, heavy swipe
    name: 'Maul', limb: 'right-arm', icon: '🐾', breakDamage: 24,
    description: 'One wide, heavy swipe.',
    counters: ['flurry', 'triple-strike'],
    effect: {
      kind: 'attack',
      cooldownMs: 12000,
      attack: { name: 'Maul', hits: [{ offset: 0, width: 44, windupMs: 3200, damage: 18 }] },
    },
  },

  // ---- other actives: a heal, stances and rushes
  vigil: {
    // the knight's counter stance: blows on her limbs are parried and struck back at, fast; wait it out, or
    // break it with a full Charge
    name: 'Vigil', limb: 'right-leg', icon: '👁️', breakDamage: 24,
    description: 'A stance: for a while, every blow on its limbs is parried and struck back at. Wait it out, or break it with a full Charge.',
    counters: ['flurry', 'triple-strike', 'sunder'],
    effect: {
      kind: 'stance',
      durationMs: 3000,
      cooldownMs: 14000,
      breakCharge: 1,
      counter: { name: 'Riposte', hits: [{ offset: 0, width: 28, windupMs: 900, damage: 12 }] },
    },
  },
  'tea-time': {
    // Rena pours a cup: a slow mark on the ring that does no damage. Clash it or answer it, or she drinks and
    // heals 14. Guarding doesn't stop it
    name: 'Tea Time', limb: 'left-leg', icon: '🍵', breakDamage: 24,
    description: "Pours a cup of tea: a slow mark on the ring. Clash it or answer it, or she drinks it and heals. Guarding won't stop it.",
    counters: ['shield', 'riposte', 'charge'],
    effect: { kind: 'attack', cooldownMs: 16000, attack: { name: 'Tea Time', heal: 14, aim: 'away', hits: [{ offset: 0, width: 30, windupMs: 3000, damage: 0 }] } },
  },


  // ---- passives: always on while their limb holds
  'iron-ward': {
    // one limb at random each round (never its own): it takes no damage, so its techniques can't break
    name: 'Iron Ward', limb: 'left-arm', icon: '🛡️', breakDamage: 24,
    description: "Wards another limb, a new one each round: it takes no damage, so its techniques can't break.",
    counters: ['sunder', 'deathblow'],
    effect: { kind: 'ward', limbs: 1 },
  },
  'bramble-skin': {
    // thorns over two limbs at random, spilling 5–25° past them: holding the button over them hurts a lot
    name: 'Bramble Skin', limb: 'right-leg', icon: '🌿', breakDamage: 24,
    description: 'Thorns over two limbs: holding the button over them hurts a lot.',
    counters: ['charge', 'shield', 'riposte'],
    effect: { kind: 'thorns', damagePerSecond: 24, limbs: 2, spread: [5, 25] },
  },
  'plate-armor': {
    // two limbs at random, anew each round: 3 off every blow, toward breaking too
    name: 'Plate Armor', limb: 'left-arm', icon: '🛡️', breakDamage: 24,
    description: 'Two limbs take less from every blow, toward breaking too.',
    counters: ['flurry', 'triple-strike'],
    effect: { kind: 'armor', reduction: 3, limbs: 2 },
  },
  momentum: {
    // every blow not clashed or answered speeds it up 10%, up to 3; a clash, an answer or a break resets it
    name: 'Momentum', limb: 'left-leg', icon: '🔥', breakDamage: 24,
    description: 'Every blow that gets through speeds it up, up to 3 times. A clash, an answer or a break resets it.',
    counters: ['shield', 'riposte', 'iron-skin'],
    effect: { kind: 'momentum', perStack: 0.1, maxStacks: 3 },
  },
  'minds-eye': {
    // Rena reads you: the same limb twice in a row is caught bare-handed, and sets the player's actives back 2s
    name: "Mind's Eye", limb: 'right-leg', icon: '👁️', breakDamage: 24,
    description: 'Hit the same limb twice in a row and she catches it, setting your actives back 2 seconds.',
    counters: ['flurry', 'triple-strike'],
    effect: { kind: 'read', delayMs: 2000 },
  },
  quickstep: {
    // everything a little faster
    name: 'Quickstep', limb: 'left-leg', icon: '💨', breakDamage: 24,
    description: 'Its wind-ups and rests are 15% shorter.',
    counters: ['parry', 'riposte'],
    effect: { kind: 'haste', multiplier: 0.85 },
  },
  'razor-edge': {
    // the thief's: every hit of hers 40% narrower, so there's less room to clash or answer it (guards don't care)
    name: 'Razor Edge', limb: 'right-arm', icon: '🔪', breakDamage: 24,
    description: 'Her blows are much narrower on the ring: harder to clash, evade or parry.',
    counters: ['parry', 'evade', 'triple-strike'],
    effect: { kind: 'narrow', multiplier: 0.6 },
  },
  bristle: {
    // the beast's thorns, lighter than the thief's but spilling further
    name: 'Bristle', limb: 'right-leg', icon: '🌵', breakDamage: 24,
    description: 'Thorns over two limbs, spreading far past them: holding the button over them hurts.',
    counters: ['charge', 'shield', 'riposte'],
    effect: { kind: 'thorns', damagePerSecond: 16, limbs: 2, spread: [10, 35] },
  },
};

/** Enemy techniques out of the game, kept to bring back: checked at Boot, never picked or fielded. */
export const STORED_ENEMY_TECHNIQUES: Record<string, EnemyTechniqueDef> = {
  frenzy: {
    // a few seconds of attacks back to back, a third faster, then a long rest. Out in 0.7.0: the owner didn't like it
    name: 'Frenzy', limb: 'left-arm', icon: '💢', breakDamage: 24,
    description: 'For a few seconds its attacks come back to back and faster; then it rests.',
    counters: ['charge', 'deathblow'],
    effect: { kind: 'rush', cooldownMs: 18000, durationMs: 4000, gapMs: [300, 600], haste: 0.7, restMs: 6000 },
  },
};
