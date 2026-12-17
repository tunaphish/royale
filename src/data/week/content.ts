import { PASSIVES, PLAYER, TECHNIQUES } from '../battle';
import type { BoonDef, PotionDef, RelicDef, WeekData } from '../../model/week/types';

/**
 * What a duel week is made of: techniques (Battle's, as cards), relics,
 * potions, Sunday's boons, the duel masters who post the schedule, the
 * instructors who run sessions, the students who sign up, who's fought, and the events.
 */

/** Every technique and passive the player can own, from Battle's data. */
export const WEEK_TECHNIQUES: WeekData['techniques'] = {
  ...Object.fromEntries(Object.entries(TECHNIQUES).map(([id, t]) => [id, { name: t.name, description: t.description, passive: false }])),
  ...Object.fromEntries(Object.entries(PASSIVES).map(([id, p]) => [id, { name: p.name, description: p.description, passive: true }])),
};

/** Always on once picked up. The PoC's work outside fights; relics that change a fight wait for the new combat. */
export const RELICS: Record<string, RelicDef> = {
  'mended-gauntlet': { name: 'Mended Gauntlet', description: '+10 max HP.', effect: { kind: 'maxHp', amount: 10 } },
  'field-dressing': { name: 'Field Dressing', description: 'Heal 6 HP after every fight you win.', effect: { kind: 'healAfterFight', amount: 6 } },
  'fallen-purse': { name: "A Fallen Soldier's Purse", description: '10 more gold after every fight you win.', effect: { kind: 'goldAfterFight', amount: 10 } },
  'medic-token': { name: "Medic's Token", description: 'The infirmary heals 50% of your max HP.', effect: { kind: 'infirmary', share: 0.5 } },
  'quartermaster-seal': { name: "Quartermaster's Seal", description: 'Everything in shops costs 25% less.', effect: { kind: 'shopDiscount', share: 0.25 } },
  'scholar-lens': { name: "Scholar's Lens", description: 'One more technique to pick from after every fight.', effect: { kind: 'offer', extra: 1 } },
};

/** Drunk from the menu, outside fights. Potions in fights wait for the new combat. */
export const POTIONS: Record<string, PotionDef> = {
  draught: { name: 'Healing Draught', description: 'Heal 20 HP.', effect: { kind: 'heal', amount: 20 } },
  salve: { name: 'Field Salve', description: 'Heal half your max HP.', effect: { kind: 'healShare', share: 0.5 } },
  tonic: { name: 'Iron Tonic', description: '+5 max HP.', effect: { kind: 'maxHp', amount: 5 } },
  insight: { name: 'Draught of Insight', description: 'Two more techniques to pick from after your next fight.', effect: { kind: 'insight', extra: 2 } },
};

/** Sunday: one of three. */
export const BOONS: Record<string, BoonDef> = {
  vigor: { name: '+10 max HP', effect: { kind: 'maxHp', amount: 10 } },
  relic: { name: 'A random relic', effect: { kind: 'relic' } },
  purse: { name: '100 gold', effect: { kind: 'gold', amount: 100 } },
  technique: { name: 'A random technique', effect: { kind: 'technique' } },
  stock: { name: 'Fill your potion slots', effect: { kind: 'potions' } },
};

/** Assigned to the school for a week, one at a time; they post the schedule on Sunday. Only Lorn, for now. */
export const DUEL_MASTERS: WeekData['masters'] = {
  lorn: { character: 'lorn', sunday: 'week-sunday' },
};

/** Back from the front, running sessions. Names only, for now; `short` is what fits on the calendar. */
export const INSTRUCTORS: WeekData['instructors'] = {
  kass: { name: 'Drillmaster Kass', short: 'Kass' },
  ilse: { name: 'Medic Ilse', short: 'Ilse' },
  hollis: { name: 'Old Hollis', short: 'Hollis' },
  bram: { name: 'Forgemaster Bram', short: 'Bram' },
  wren: { name: 'Scholar Wren', short: 'Wren' },
  oduya: { name: 'Captain Oduya', short: 'Oduya' },
  marrow: { name: 'Sergeant Marrow', short: 'Marrow' },
  teague: { name: 'Lieutenant Teague', short: 'Teague' },
};

export const WEEK_CONTENT: Omit<WeekData, 'tuning'> = {
  techniques: WEEK_TECHNIQUES,
  relics: RELICS,
  potions: POTIONS,
  boons: BOONS,
  instructors: INSTRUCTORS,
  masters: DUEL_MASTERS,
  // characters with art, who can sign up for sessions (the opponent doesn't)
  students: ['mage', 'witch', 'rena', 'knight', 'thief'],
  // only these enemies have fights of their own; the rest of the cast fights as them
  enemies: {
    duel: ['knight', 'rena', 'thief'],
    elite: ['knight', 'rena'],
    easy: ['beast', 'thief'],
    hard: ['thief', 'knight', 'rena'],
  },
  events: ['week-event-crossroads', 'week-event-letter', 'week-event-cellar', 'week-event-wager'],
  start: { hp: PLAYER.health, gold: 99, techniques: ['charge', 'parry', 'iron-skin'] },
};

/** Where each part of the week plays: a place in `data/places.ts`, as `#place` takes it. */
export const WEEK_PLACES = {
  // Sunday, and the schedule before the week's first slot
  schedule: 'classroom',
  training: 'training',
  elite: 'training',
  duel: 'training',
  infirmary: 'dorm',
  shop: 'town',
  treasure: 'library',
  event: 'library',
} as const;

/** The week's song, while the player has the schedule. */
export const WEEK_MUSIC = 'day-with-coffee';
