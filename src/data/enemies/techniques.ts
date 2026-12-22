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
 * attacks, stances, rests) are in its strings; passives
 * are always on.
 */
export const ENEMY_TECHNIQUES: Record<string, EnemyTechniqueDef> = {
  // ---- signature attacks: in the enemy's strings, with its plain attacks
  'trinity-edge': {
    // the knight's, added for her third HP bar: her three attacks in one pattern, always in this order. Her sigil
    // shows alone, landing at 5.7s (strike it twice, or block it). Her cut and jab show two turns of the indicator in
    // (4.5s), so they can't be cleared early: the cut evaded 1.41–1.59s after that, landing 2.15s after (time to block
    // if that misses); the jab, a lap on, shown a moment after the cut so the indicator has gone by, landing 2.45s
    // after, the indicator in it only in its last 0.08s (block it, or a very hard evade). Times at 160°/s
    name: 'Trinity Edge', icon: '🔺',
    description: 'A sigil, a cut and a jab, one after another: strike, evade, block.',
    effect: {
      kind: 'attack',
      attack: {
        name: 'Trinity Edge',
        aim: 'indicator',
        hits: [
          { offset: 130, width: 40, windupMs: 5210, damage: 12, cast: true, threshold: 8 },
          { offset: 240, width: 28, windupMs: 6160, showsMs: 2150, damage: 12 },
          { offset: 26, width: 14, windupMs: 6460, showsMs: 2200, damage: 6 },
        ],
      },
    },
  },
  meteor: {
    // the mage's signature: a big, wide, slow cast ahead of the indicator, half the player's HP (60). At 160°/s the
    // indicator gets into it 0.6s after it shows (through by 0.9s) and again 2.8–3.2s in, before it lands at 5.7s:
    // two full turns, even slowed by every well of hers. Three Attacks stop it (four on its ward, in Arcane Ward)
    name: 'Meteor', icon: '☄️',
    description: 'A huge, slow cast. Strike it before it lands.',
    effect: {
      kind: 'attack',
      attack: { name: 'Meteor', aim: 'indicator', cast: true, hits: [{ offset: 120, width: 50, windupMs: 5700, damage: 30, threshold: 12 }] },
    },
  },
  'hundred-cuts': {
    // the thief's: two quick cuts in a run ahead of the indicator, which goes through them at 1.41–1.59s and
    // 1.6–1.78s after the arcs start out: two evades back to back. They land at 2.1s and 2.48s, so a missed one leaves
    // half a second to block (three cuts once she's added Sleight of Hand)
    name: 'Hundred Cuts', icon: '🗡️',
    description: 'Two quick cuts in a run along the ring.',
    counters: ['deathblow'],
    effect: {
      kind: 'attack',
      attack: {
        name: 'Hundred Cuts',
        aim: 'indicator',
        hits: [
          { offset: 240, width: 28, windupMs: 1730, damage: 11 },
          { offset: 270, width: 28, windupMs: 2105, damage: 11 },
        ],
      },
    },
  },
  'crescent-cleave': {
    // a big one: 30 in one arc
    name: 'Crescent Cleave', icon: '🌙',
    description: 'One huge, slow blow.',
    effect: {
      kind: 'attack',
      attack: { name: 'Crescent Cleave', hits: [{ offset: 0, width: 40, windupMs: 2250, damage: 45 }] },
    },
  },
  oathblade: {
    // the knight's: super armor. Taps and charges into it go through at half damage
    // and it still lands: evade it or block it
    name: 'Oathblade', icon: '⚔️',
    description: 'A heavy blow with super armor: light blows and charges go through at half damage and it still lands. Evade or block it.',
    counters: ['charge'],
    effect: {
      kind: 'attack',
      attack: { name: 'Oathblade', superArmor: 0.5, hits: [{ offset: 0, width: 36, windupMs: 2100, damage: 36 }] },
    },
  },
  'swallow-return': {
    // Rena's: a cut that turns back like a swallow: 1.6s in it jumps to the other side of the ring and lands
    // 1s later. Untouchable until it turns: wait for it, then evade or block
    name: 'Swallow Return', icon: '🐦',
    description: "A cut that jumps to the other side of the ring partway through. You can't touch it until it turns.",
    effect: {
      kind: 'attack',
      attack: { name: 'Swallow Return', turn: { afterMs: 1200, by: 180 }, hits: [{ offset: 0, width: 28, windupMs: 1950, damage: 27 }] },
    },
  },
  iai: {
    // Rena's quick draw: sheathed, hidden until its last 0.7s, landing 3s after it's on the ring. Its crit zone
    // is three times as wide: a crit evade cuts it off clean and staggers her 2.5s
    name: 'Iai: Severing Draw', icon: '🌸',
    description: 'A draw hidden until its last moments. Its crit zone is wide: a crit evade cuts it off and staggers her.',
    effect: {
      kind: 'attack',
      attack: { name: 'Severing Draw', hiddenMs: 1725, dazeMs: 2500, hits: [{ offset: 0, width: 30, windupMs: 2250, damage: 42, critWidth: 9 }] },
    },
  },
  maul: {
    // the beast's: one wide, heavy swipe
    name: 'Maul', icon: '🐾',
    description: 'One wide, heavy swipe.',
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
    description: "Pours a cup of tea: a slow mark on the ring. Evade it, or she drinks it and heals. Guarding won't stop it.",
    counters: ['charge'],
    effect: { kind: 'attack', attack: { name: 'Tea Time', heal: 14, aim: 'away', hits: [{ offset: -120, width: 30, windupMs: 2250, damage: 0 }] } },
  },

  // ---- passives: always on
  'razor-wire': {
    // the thief's (the beast can pick it too): thorns on two 45° stretches of the ring, apart. Holding a slot
    // over them hurts a lot (10 a pass), so her strings, long to block, are better evaded, or the wire broken first.
    // Each stretch is one of her Techniques: Magic breaks it, and with all broken she staggers
    name: 'Razor Wire', icon: '➰',
    description: 'Wire on two stretches of the ring: holding a slot over it hurts a lot. Break both to stagger her.',
    counters: ['charge'],
    effect: { kind: 'thorns', damagePerSecond: 36, bands: 2, width: [45, 45] },
  },
  'barbed-wire': {
    // the thief's from her second HP bar on, in place of Razor Wire: three stretches
    name: 'Barbed Wire', icon: '➰',
    description: 'Wire on three stretches of the ring: holding a slot over it hurts a lot. Break all three to stagger her.',
    counters: ['charge'],
    effect: { kind: 'thorns', damagePerSecond: 36, bands: 3, width: [45, 45] },
  },
  'half-plate': {
    // the knight's, for her first HP bar: two of her zones plated (any two) as it starts, and again when a Stagger is
    // over. Light blows (under 10) do half; heavy ones (a near-full charge, Deathblow) go through whole. Each plate is
    // one of her Techniques: Magic breaks it, and with both broken she staggers
    name: 'Half-Plate', icon: '🛡️',
    description: 'Two of her zones start plated: light blows there do half, heavy blows go through. Break both to stagger her.',
    effect: { kind: 'plate', sets: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]], heavyFrom: 10, takes: 0.5 },
  },
  'heavy-plate': {
    // the knight's from her second HP bar on, in place of Half-Plate: three zones plated
    name: 'Heavy Plate', icon: '🛡️',
    description: 'Three of her zones start plated: light blows there do half, heavy blows go through. Break all three to stagger her.',
    effect: { kind: 'plate', sets: [[0, 1, 2], [1, 2, 3], [2, 3, 0], [3, 0, 1]], heavyFrom: 10, takes: 0.5 },
  },
  sharpened: {
    // the knight's, added for her second HP bar: each of her plain attacks harder in its own way. Grip Jab lands
    // sooner (0.975s → 0.75s, placed so the indicator still gets into it at the very end); Longsword Cut becomes two
    // cuts on a 0.45s beat, landing 2.37s and 2.82s after the arcs start out, each placed like the baseline (the
    // indicator is in them 1.62–1.79s and 2.07–2.24s in): two evades in rhythm, with time to block if one misses; Sigil Flare's arc narrows
    // (40° → 30°: a shorter window to strike it twice)
    name: 'Sharpened', icon: '🗡️',
    description: 'Her jab lands sooner, her cut comes twice, her sigil narrows.',
    effect: {
      kind: 'hone',
      attacks: {
        'Grip Jab': { offset: 114, windupMs: 750 },
        'Longsword Cut': {
          hits: [
            { offset: 273, width: 28, windupMs: 2000, damage: 12 },
            { offset: 345, width: 28, windupMs: 2450, damage: 12 },
          ],
        },
        'Sigil Flare': { width: 30 },
      },
    },
  },
  'sleight-of-hand': {
    // the thief's, added before round 2: each of her attacks one blow longer. Hundred Cuts a third cut on its beat;
    // Needle Jab a second jab on the indicator's way, each reached in its last 0.1s (a pattern's arcs come out first, so
    // they land at 1.345s and 1.57s); Smoke Hex a second sigil further along
    // the indicator's way, which it passes through 1.2–1.5s in
    name: 'Sleight of Hand', icon: '🃏',
    description: 'Every attack of hers comes with one more blow.',
    effect: {
      kind: 'hone',
      attacks: {
        'Hundred Cuts': {
          hits: [
            { offset: 240, width: 28, windupMs: 1730, damage: 11 },
            { offset: 270, width: 28, windupMs: 2105, damage: 11 },
            { offset: 300, width: 28, windupMs: 2480, damage: 11 },
          ],
        },
        'Needle Jab': {
          hits: [
            { offset: 207, width: 16, windupMs: 975, damage: 6 },
            { offset: 243, width: 16, windupMs: 1200, damage: 6 },
          ],
        },
        'Smoke Hex': {
          hits: [
            { offset: 140, width: 50, windupMs: 4500, damage: 10, threshold: 8 },
            { offset: 220, width: 50, windupMs: 5000, damage: 10, threshold: 8 },
          ],
        },
      },
    },
  },
  'shadow-partner': {
    // the thief's, for her third HP bar, in place of Sleight of Hand: her two physical attacks (not Smoke Hex) played over by her shadow at half
    // damage, drawn dark: the whole attack again 0.9s after its last blow, turned round the ring by as far as the
    // indicator runs meanwhile (at 160°/s) less 0.2s, so the indicator, following on from each blow, gets to its
    // shadow 0.2s before it lands, clear of the attack.
    // Twice the blows to evade; cheap to block, but a long hold crosses her Razor Wire
    name: 'Shadow Partner', icon: '👥',
    description: 'Her shadow plays her cuts and jabs over again after her, at half damage.',
    effect: { kind: 'echo', attacks: ['Hundred Cuts', 'Needle Jab'], delayMs: 900, leadMs: 200, indicatorSpeed: 160, share: 0.5 },
  },
  'gravity-well': {
    // the mage's: two 40° stretches of the ring, apart, where the indicator runs at half its speed (a sprint's too),
    // so a cast just past one is harder to reach. Her Techniques: Magic inside one takes it off, both off staggers her
    name: 'Gravity Well', icon: '🌀',
    description: 'Two stretches of the ring where your indicator slows to half speed. Break both to stagger her.',
    counters: ['sprint'],
    effect: { kind: 'well', multiplier: 0.5, bands: 2, width: [40, 40] },
  },
  'gravity-field': {
    // the mage's from her second HP bar on, in place of Gravity Well: three stretches, a little narrower (30°), so
    // the indicator still comes round to every cast in time
    name: 'Gravity Field', icon: '🌌',
    description: 'Three stretches of the ring where your indicator slows to half speed. Break all three to stagger her.',
    counters: ['sprint'],
    effect: { kind: 'well', multiplier: 0.5, bands: 3, width: [30, 30] },
  },
  twincast: {
    // the mage's, for her second HP bar: Arcane Bolt twice, the second 100° further along the indicator's way, landing
    // 0.75s after the first, so each can be struck in turn, wells or not
    name: 'Twincast', icon: '✨',
    description: 'Her Arcane Bolt comes twice.',
    effect: {
      kind: 'hone',
      attacks: {
        'Arcane Bolt': {
          hits: [
            { offset: 110, width: 40, windupMs: 5700, damage: 10, threshold: 4 },
            { offset: 210, width: 40, windupMs: 6450, damage: 10, threshold: 4 },
          ],
        },
      },
    },
  },
  'arcane-ward': {
    // the mage's, for her third HP bar, in place of Twincast: every cast of hers warded over the first three quarters of its arc (the part
    // the indicator gets to first). A blow there breaks the ward and counts for nothing else; from then on, and in
    // the last quarter at any time, blows count toward the cast's threshold. Magic breaks one layer, like any blow
    name: 'Arcane Ward', icon: '🔮',
    description: 'Her casts are warded: the first blow only breaks the ward. Strike the far end to get past it.',
    effect: { kind: 'ward', share: 0.75 },
  },
  'hexed-touch': {
    // the witch's, for her third HP bar: Evil Eye getting through (any damage past a block) puts back a curse too, on top
    // of taking a Technique
    name: 'Hexed Touch', icon: '🖐️',
    description: 'When her Magic gets through, it also puts back a curse you lifted.',
    effect: { kind: 'hex' },
  },
  leaden: {
    // the witch's, from the start. Its sigil up, every ATB bar refills at 70%
    name: 'Leaden', icon: '⚓',
    description: 'A curse: your ATB refills 30% slower until Magic lifts its sigil. Lift every curse to stagger her.',
    counters: ['quick-hands'],
    effect: { kind: 'curse', curse: { kind: 'leaden', refill: 0.7 }, width: 30 },
  },
  jinx: {
    // the witch's, from the start. Its sigil up, Block takes 3 off, not 6
    name: 'Jinx', icon: '🐈‍⬛',
    description: 'A curse: Block takes off half as much until Magic lifts its sigil.',
    effect: { kind: 'curse', curse: { kind: 'jinx', blockTakes: 0.5 }, width: 30 },
  },
  muddle: {
    // the witch's, from her second HP bar on. Its sigil up, Magic channels in 12s (8), Buff and Haste in 7.5s (5)
    name: 'Muddle', icon: '💫',
    description: 'A curse: your casts take 50% longer until Magic lifts its sigil.',
    effect: { kind: 'curse', curse: { kind: 'muddle', channel: 1.5 }, width: 30 },
  },
  momentum: {
    // every blow not cancelled speeds it up 10%, up to 3; cancelling one of its attacks resets it
    name: 'Momentum', icon: '🔥',
    description: 'Every blow that gets through speeds it up, up to 3 times. Cancelling one of its attacks resets it.',
    counters: ['iron-skin'],
    effect: { kind: 'momentum', perStack: 0.1, maxStacks: 3 },
  },
  quickstep: {
    // everything a little faster
    name: 'Quickstep', icon: '💨',
    description: 'Everything it does is 15% quicker.',
    effect: { kind: 'haste', multiplier: 0.85 },
  },
  'razor-edge': {
    // the thief's: every hit of hers 40% narrower, so there's less room to answer it (guards don't care)
    name: 'Razor Edge', icon: '🔪',
    description: 'Her blows are much narrower on the ring: harder to evade.',
    effect: { kind: 'narrow', multiplier: 0.6 },
  },
  bristle: {
    // the beast's thorns, lighter than Razor Wire's but wider
    name: 'Bristle', icon: '🌵',
    description: 'Thorns on two wide stretches of the ring: holding the button over them hurts.',
    counters: ['charge'],
    effect: { kind: 'thorns', damagePerSecond: 24, bands: 2, width: [40, 80] },
  },
};
