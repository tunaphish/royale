import type { EnemyDef } from '../../model/battle/types';

/**
 * The mage: magic. Her threat is Meteor, a huge, slow cast (54: from full HP,
 * one jab from losing) that only a blow inside its arc stops; her plain
 * attacks are a strike check (Arcane Bolt, a cast) and a block check (Frost
 * Needle). Gravity Well slows the indicator on two stretches of the ring, so
 * a cast past one is harder to reach; Sunder takes a well off. Each round
 * Meteor is harder to stop: Quickcast before round 2 (her casts 25% sooner),
 * Arcane Ward before round 3 (her casts warded over their first three quarters:
 * two blows to stop, or one on the far end).
 */
export const MAGE: EnemyDef = {
  name: 'Mage',
  character: 'mage',
  story: 'battle-mage',
  background: 'forest',
  health: 35,
  rounds: 3,
  pose: 'mage-pose',
  music: 'knight',
  techniques: ['meteor', 'gravity-well'],
  behavior: {
    openingMs: [2500, 3500],
    // slow and deliberate: one or two actions, then a long breath
    pacing: { actions: [1, 2], gapMs: [1400, 1800], restMs: [4000, 5000] },
    rotation: [
      // no cooldown: Meteor is just picked less often than her plain attacks
      { use: 'meteor', weight: 0.5 },
      // a block check, the knight's Grip Jab: weak, quick and narrow, just behind the indicator, almost a lap away
      { attack: { name: 'Frost Needle', aim: 'indicator', hits: [{ offset: -45, width: 14, windupMs: 975, damage: 6 }] } },
      // a strike check, the knight's Sigil Flare: a cast ahead of the indicator, which passes through it 0.85–1.0s in;
      // it lands at 1.5s
      { attack: { name: 'Arcane Bolt', aim: 'indicator', cast: true, hits: [{ offset: 150, width: 28, windupMs: 1500, damage: 10 }] } },
    ],
    // a set progression: Quickcast (her casts sooner) for round 2; Arcane Ward (her casts warded) for round 3
    picks: { pool: [], rounds: { 2: { add: 'quickcast' }, 3: { add: 'arcane-ward' } } },
  },
};
