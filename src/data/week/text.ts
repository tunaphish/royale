import type { Activity } from '../../model/week/types';

/** Every word the duel week shows outside its stories. */
export const WEEK_TEXT = {
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  slots: ['morning', 'afternoon', 'evening'],
  sunday: 'Sun',
  saturday: 'Sat',
  activities: {
    training: 'Training',
    elite: 'Elite spar',
    event: 'Event',
    infirmary: 'Infirmary',
    shop: 'Shop',
    treasure: 'Treasure',
  } satisfies Record<Activity, string>,
  /** The marks on the map, one per activity. */
  marks: {
    training: '',
    elite: '!',
    event: '?',
    infirmary: '+',
    shop: '$',
    treasure: '*',
  } satisfies Record<Activity, string>,
  camp: {
    dropIn: (activity: string) => `Drop-in: ${activity}`,
    span: (from: string, to: string, slots: number) => (slots > 1 ? `${from} to ${to}, ${slots} slots` : from),
    students: (names: string) => `Signed up: ${names}`,
    where: 'Where next?',
    join: 'Join',
    notNow: 'Not now',
  },
  boon: { title: 'A gift before the week starts. Pick one.' },
  reward: { title: 'Pick a technique.', skip: 'Skip', passive: 'passive', active: 'active' },
  shop: {
    title: (gold: number) => `The shop. You have ${gold} gold.`,
    item: (name: string) => name,
    price: (price: number) => `${price} gold`,
    kinds: { technique: 'technique', relic: 'relic', potion: 'potion' },
    leave: 'Leave',
  },
  hud: { hp: 'HP', gold: (gold: number) => `${gold} gold`, opponent: (name: string) => `Saturday: ${name}` },
  menu: {
    open: 'Open the menu',
    close: 'Close the menu',
    tabs: { build: 'Build', bag: 'Bag', settings: 'Settings' },
    quit: 'Save and quit',
    techniques: 'Techniques',
    relics: 'Relics',
    potions: (count: number, slots: number) => `Potions (${count}/${slots})`,
    none: 'None',
    drink: (name: string) => `Drink: ${name}`,
  },
  banners: {
    heal: (amount: number) => `+${amount} HP`,
    maxHp: (amount: number) => `+${amount} max HP`,
    got: (name: string) => `Got: ${name}`,
  },
  over: { menu: 'Back to the main menu' },
};
