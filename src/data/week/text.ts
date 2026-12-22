import type { Activity, SlotOp } from '../../model/week/types';

/**
 * Every word the duel week shows outside its stories. Game terms only: what
 * happens is told by the stories, and shown by the HUD, cards and the calendar.
 */
export const WEEK_TEXT = {
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  slots: ['Morning', 'Afternoon', 'Evening'],
  sunday: 'Sunday',
  saturday: 'Saturday',
  /** The calendar shows icons: these are their names for screen readers and on hover. */
  activities: {
    training: 'Training',
    elite: 'Sparring',
    event: 'Event',
    infirmary: 'Infirmary',
    shop: 'Shop',
    treasure: 'Treasure',
  } satisfies Record<Activity, string>,
  /** The calendar: an activity a cell, and the time of day beside each row. */
  activityIcons: {
    training: '⚔️',
    elite: '🥊',
    event: '❓',
    infirmary: '❤️',
    shop: '💰',
    treasure: '🎁',
  } satisfies Record<Activity, string>,
  slotIcons: ['🌅', '☀️', '🌙'],
  /** Saturday's afternoon on the calendar, with who it's against. */
  duel: { icon: '👑', label: (name: string) => `The duel: ${name}` },
  calendar: {
    title: (master: string) => `${master}'s schedule`,
    open: 'Open the schedule',
    join: 'Join',
    /** On to the next slot. */
    next: 'Next',
    close: 'Close',
  },
  reward: {
    title: 'Spoils',
    gold: (amount: number) => `${amount} gold`,
    technique: 'Pick a technique',
    potionsFull: 'potions full',
    slotsFull: 'no empty slot',
    leave: 'Move on',
    skip: 'Skip',
    back: 'Back',
    /** Under a technique that was given, not picked. */
    take: 'Take',
  },
  /** Icons for the spoils that aren't a relic or potion. */
  icons: { gold: '🪙', technique: '🃏' },
  shop: {
    /** Flavour only: the gold is on the HUD. */
    title: 'A peddler has spread a blanket by the gate.',
    price: (price: number) => `${price} gold`,
    kinds: { technique: 'technique', relic: 'relic', potion: 'potion' },
    leave: 'Leave',
  },
  /** A slot to pick, by what's done to it. */
  prompt: {
    titles: {
      place: 'Pick an empty slot',
      empty: 'Empty a slot',
      treat: 'Treat an injury',
      transform: 'Transform an action',
      upgrade: 'Upgrade an action',
      copy: 'Copy an action',
      burn: 'Burn an action',
      give: 'Give up an action',
    } satisfies Record<SlotOp, string>,
    confirm: { place: 'Place', empty: 'Empty', treat: 'Treat', transform: 'Transform', upgrade: 'Upgrade', copy: 'Copy', burn: 'Burn', give: 'Give' } satisfies Record<SlotOp, string>,
    burn: ({ heal, maxHp }: { heal: number; maxHp: number }, full: number) =>
      `${maxHp > 0 ? `+${maxHp} max HP. ` : ''}${heal >= full ? 'Heals you fully.' : `Heals ${heal} HP.`}`,
  },
  infirmary: {
    heal: (amount: number) => ({ label: 'Lie down', detail: `Heal ${amount} HP` }),
    treat: { label: 'Have it seen to', detail: 'Treat an injury' },
    upgrade: { label: 'Practise in the empty ward', detail: 'Upgrade an action' },
  },
  hud: { hp: 'HP', drink: 'Drink' },
  menu: {
    open: 'Open the menu',
    close: 'Close the menu',
    tabs: { stances: 'Stances', settings: 'Settings' },
    quit: 'Save and quit',
    stance: (n: number) => `Stance ${n + 1}`,
    empty: 'Empty',
    /** The stances owned but not equipped. */
    benched: 'Not equipped',
  },
  over: { menu: 'Back to the main menu' },
};
