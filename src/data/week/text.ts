import type { Activity } from '../../model/week/types';

/**
 * Every word the duel week shows outside its stories. Game terms only: what
 * happens is told by the stories, and shown by the HUD, cards and the calendar.
 */
export const WEEK_TEXT = {
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  slots: ['Morning', 'Afternoon', 'Evening'],
  sunday: 'Sunday',
  saturday: 'Saturday',
  activities: {
    training: 'Training',
    elite: 'Sparring',
    event: 'Event',
    infirmary: 'Infirmary',
    shop: 'Shop',
    treasure: 'Treasure',
  } satisfies Record<Activity, string>,
  /** The calendar's own column, one per slot: what was played, and `dead` for a dead slot ahead (rolled when it comes). */
  marks: {
    training: '•',
    elite: '!',
    event: '…',
    infirmary: '+',
    shop: '$',
    treasure: '*',
    dead: '?',
  } satisfies Record<Activity | 'dead', string>,
  calendar: {
    title: (master: string) => `${master}'s schedule`,
    open: 'Open the schedule',
    join: 'Join',
    close: 'Close',
  },
  boon: { title: 'A gift before the week starts. Pick one.' },
  reward: {
    title: 'Spoils',
    gold: (amount: number) => `${amount} gold`,
    technique: 'Pick a technique',
    potionsFull: 'potions full',
    leave: 'Move on',
    skip: 'Skip',
    back: 'Back',
    passive: 'passive',
    active: 'active',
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
  hud: { hp: 'HP', opponent: (name: string) => `Saturday: ${name}`, drink: 'Drink' },
  menu: {
    open: 'Open the menu',
    close: 'Close the menu',
    tabs: { loadout: 'Loadout', build: 'Build', settings: 'Settings' },
    quit: 'Save and quit',
    techniques: 'Techniques',
    stance: (n: number) => `Stance ${n + 1}`,
    empty: 'Empty',
    clear: 'Leave it empty',
  },
  over: { menu: 'Back to the main menu' },
};
