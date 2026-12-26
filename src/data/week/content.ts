import { ACTIONS, INJURIES, OPENING_LOADOUT, PLAYER, STANCES, upgradedId } from '../battle';
import { kindOf } from '../../model/battle/duel';
import type { PotionDef, RelicDef, WeekData } from '../../model/week/types';

/**
 * What a duel week is made of: actions and named stances (Battle's, as cards), relics,
 * potions, the duel masters who post the schedule, the
 * students to spar with, who's fought, and the events.
 */

/** The slot an action has in the starting kit, so it's in the same place in a new stance (the first, if it isn't in it). */
const homeSlot = (id: string): number => Math.max(0, ...OPENING_LOADOUT.stances.map((slots) => slots.indexOf(id)));

/** Every action the player can own, upgraded ones too, from Battle's data. */
export const WEEK_TECHNIQUES: WeekData['techniques'] =
  Object.fromEntries(Object.entries(ACTIONS).map(([id, action]) => [id, {
    name: action.name,
    description: action.description,
    kind: kindOf(action),
    slot: homeSlot(id),
    upgrade: ACTIONS[upgradedId(id)] ? upgradedId(id) : null,
  }]));

/** Every injury, from Battle's data. */
export const WEEK_INJURIES: WeekData['injuries'] =
  Object.fromEntries(Object.entries(INJURIES).map(([id, { name, description }]) => [id, { name, description }]));

/** Where each named stance goes when it's picked: the starting stance (0 to 2) whose actions it suits. */
const STANCE_HOMES: Record<keyof typeof STANCES, number> = { counter: 0, reckless: 0, 'off-balance': 0, poise: 0, 'spirit-blade': 0, 'blood-debt': 0, 'steady-arm': 0, execution: 0, arcane: 1, flow: 2, swift: 2 };

/** The named stances, from Battle's data. */
export const WEEK_STANCES: WeekData['stances'] =
  Object.fromEntries(Object.entries(STANCES).map(([id, { name, description }]) => [id, { name, description, home: STANCE_HOMES[id] ?? 0 }]));

/** Always on once picked up. The PoC's work outside fights; relics that change a fight wait for the new combat. */
export const RELICS: Record<string, RelicDef> = {
  'mended-gauntlet': { name: 'Mended Gauntlet', description: '+10 max HP.', effect: { kind: 'maxHp', amount: 10 } },
  'field-dressing': { name: 'Field Dressing', description: 'Heal 6 HP after every fight you win.', effect: { kind: 'healAfterFight', amount: 6 } },
  'fallen-purse': { name: "A Fallen Soldier's Purse", description: '10 more gold after every fight you win.', effect: { kind: 'goldAfterFight', amount: 10 } },
  'medic-token': { name: "Medic's Token", description: 'The infirmary heals 50% of your max HP.', effect: { kind: 'infirmary', share: 0.5 } },
  'quartermaster-seal': { name: "Quartermaster's Seal", description: 'Everything in shops costs 25% less.', effect: { kind: 'shopDiscount', share: 0.25 } },
  'scholar-lens': { name: "Scholar's Lens", description: 'One more technique to pick from after every fight.', effect: { kind: 'offer', extra: 1 } },
};

/** Drunk from their icons on the HUD, outside fights. Potions in fights wait for the new combat. */
export const POTIONS: Record<string, PotionDef> = {
  draught: { name: 'Healing Draught', description: 'Heal 20 HP.', effect: { kind: 'heal', amount: 20 } },
  salve: { name: 'Field Salve', description: 'Heal half your max HP.', effect: { kind: 'healShare', share: 0.5 } },
  tonic: { name: 'Iron Tonic', description: '+5 max HP.', effect: { kind: 'maxHp', amount: 5 } },
  insight: { name: 'Draught of Insight', description: 'Two more techniques to pick from after your next fight.', effect: { kind: 'insight', extra: 2 } },
};

/** Assigned to the school for a week, one at a time; they post the schedule on Sunday. Only Lorn, for now. */
export const DUEL_MASTERS: WeekData['masters'] = {
  lorn: { character: 'lorn', sunday: 'week-sunday' },
};

/** What the HUD shows for a relic or potion without an `icon` of its own. */
export const DEFAULT_ICONS = { relic: '💠', potion: '🧪' };

export const WEEK_CONTENT: Omit<WeekData, 'tuning'> = {
  techniques: WEEK_TECHNIQUES,
  stances: WEEK_STANCES,
  injuries: WEEK_INJURIES,
  relics: RELICS,
  potions: POTIONS,
  masters: DUEL_MASTERS,
  // characters with art, to spar with (never the opponent)
  students: ['mage', 'witch', 'rena', 'knight', 'thief'],
  // only these students have fights of their own; the rest spar as a sparring fight dressed as them
  fighters: ['knight'],
  // the knight only, for the stances proof of concept (`docs/features/007-stances.md`): the others are reworked later.
  // Students without a fight of their own spar as her, dressed as them
  enemies: {
    duel: ['knight'],
    training: ['knight'],
    sparring: ['knight'],
  },
  // each is a parallel of one of Slay the Spire's Act 1 events (named beside it)
  events: [
    { story: 'week-event-parcels' }, // Big Fish
    { story: 'week-event-medic', needs: { gold: 35 } }, // The Cleric
    { story: 'week-event-loser' }, // Dead Adventurer
    { story: 'week-event-trophy' }, // Golden Idol
    { story: 'week-event-mushrooms' }, // Hypnotizing Colored Mushrooms
    { story: 'week-event-portraits' }, // Living Wall
    { story: 'week-event-drain' }, // Scrap Ooze
    { story: 'week-event-circle' }, // Shining Light
    { story: 'week-event-signature' }, // The Ssssserpent
    { story: 'week-event-statue' }, // Wing Statue
    { story: 'week-event-spill' }, // World of Goop
    { story: 'week-event-offering' }, // Golden Shrine
    { story: 'week-event-stall', needs: { gold: 20 } }, // The Woman in Blue
    { story: 'week-event-favour' }, // We Meet Again!
    { story: 'week-event-lab' }, // Lab
    { story: 'week-event-bonfire' }, // Bonfire Spirits
    { story: 'week-event-forge' }, // Ominous Forge
    { story: 'week-event-pool' }, // Purifier
    { story: 'week-event-mirror' }, // Transmogrifier
    { story: 'week-event-whetstone' }, // Upgrade Shrine
    { story: 'week-event-copyist' }, // Duplicator
    { story: 'week-event-spring', needs: { injury: true } }, // The Divine Fountain
  ],
  // a little hurt already: health is something to spend slots on from the first day
  start: { hp: 80, maxHp: PLAYER.health, gold: 99, stances: OPENING_LOADOUT.stances },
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
