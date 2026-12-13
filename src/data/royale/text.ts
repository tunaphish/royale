import type { Wing } from '../../model/royale/types';

/**
 * Every word the royale puts on screen. Placeholder wording. Views, the scene
 * and the model don't write English; they come here.
 */
export const ROYALE_TEXT = {
  title: 'The royale',

  wings: { north: 'north wing', west: 'west wing', river: 'river wing', centre: 'centre' } satisfies Record<Wing, string>,

  /** What each storylet is called in the box, with the student in it, if any. */
  storylets: {
    'chapel-rest': () => 'Rest in a pew',
    'tower-lookout': () => 'Climb to the lookout',
    'library-carvings': () => 'Read the carvings in the desks',
    'bridge-planks': () => 'Look over the planks',
    'boiler-switches': () => 'Try the boiler room switches',
    'headmaster-desk': () => "Go through the headmaster's desk",
    search: () => 'Search the place',
    'beast-den': () => 'Something is nesting here',
    snare: (name: string) => `${name} is caught in a snare`,
    camp: (name: string) => `${name} has made camp`,
    looting: (name: string) => `${name} is going through someone's things`,
    'lying-in-wait': () => 'Someone is lying in wait',
    'steps-in': (name: string) => `${name} is here`,
    waiting: (name: string) => `${name} is waiting for you`,
    final: (name: string) => `${name} is waiting`,
    arrival: (name: string) => `${name} walks in`,
  } as Record<string, (name: string) => string>,

  hud: {
    hp: 'HP',
    beat: (beat: number) => `Beat ${beat}`,
    left: (count: number) => `${count} left`,
    // this font has no ×
    potions: (count: number) => `Potions x${count}`,
    nextBell: (beats: number) => `Next bell in ${beats}`,
    goingDark: (what: string) => `Then the ${what} goes dark`,
    allDark: 'Only the final place is lit',
    inDark: 'You are in the dark!',
  },

  /** Where the player is, at the top of the box. */
  here: (name: string) => `${name}.`,
  hereDark: (name: string) => `${name}, in the dark.`,
  nothingHere: 'Nothing else here.',

  /** Banners for what the player picks up. */
  loot: {
    potion: 'Potion',
    got: (name: string) => `${name}!`,
  },

  /** The travel menu: the map, the player's things, the ways out. */
  travel: {
    title: 'Where to?',
    hint: 'Tap a place on the map, or pick one.',
    things: 'Your things',
    nothing: 'Nothing else.',
    relics: (names: string[]) => `Relics: ${names.join(', ')}`,
    rewards: (names: string[]) => `Found: ${names.join(', ')}`,
  },

  actions: {
    leave: 'Leave',
    stay: 'Stay here',
    whereTo: 'Which way? Tap a place on the map, or pick one.',
    dark: '(dark)',
    secret: '(secret)',
    potion: 'Drink a potion',
    back: 'Back',
    continue: 'Continue',
  },

  fight: {
    fauna: (name: string) => `A ${name.toLowerCase()} comes at you.`,
    student: (name: string) => `You square up to ${name}.`,
    ambushedBy: (name: string) => `${name} comes at you!`,
    ambushing: (name: string) => `You catch ${name} off guard.`,
    start: 'Fight',
  },

  /** What happened, for the box. */
  events: {
    moved: (place: string) => `You make your way to ${place.charAt(0).toLowerCase()}${place.slice(1)}.`,
    movedDark: (place: string) => `You feel your way through the dark to ${place.charAt(0).toLowerCase()}${place.slice(1)}.`,
    darkToll: (hp: number) => `The dark gnaws at you: −${hp} HP.`,
    bell: 'The bell tolls.',
    potionDrunk: (hp: number) => `You drink a potion. +${hp} HP.`,
    beatFauna: (gold: number) => `The beast falls. ${gold}g.`,
    beatStudent: (name: string, gold: number) => `${name} is out. You take ${gold}g.`,
    loot: (name: string) => `You take the ${name}.`,
    fled: (gold: number, hp: number) => `You get away, dropping ${gold}g. −${hp} HP.`,
    ambushed: 'Something moves in the dark.',
    final: (name: string) => `Every light has gone out but this one. ${name} is here.`,
    out: 'You are out of the royale.',
    /** After a fight a storylet started, when it has no `after` knot. */
    afterFight: 'You catch your breath.',
  },

  bell: {
    opening: 'The lamps of the Old Campus flicker on. A voice carries over the grounds:',
    title: (bell: number) => `The bell tolls (${bell} of 4). The voice again:`,
    fallen: (names: string[]) => (names.length === 0 ? 'Nobody has fallen.' : `Fallen: ${names.join(', ')}.`),
    next: (what: string) => `At the next bell, the ${what} goes dark.`,
    nextFinal: 'At the next bell, every lamp goes dark but one.',
    final: (place: string) => `The last lamp burns at ${place.charAt(0).toLowerCase()}${place.slice(1)}.`,
  },

  /** What the run came to is told in its story (`royale-results.ink`); this is only the way on. */
  results: {
    nextWeek: (week: number) => `On to week ${week}`,
  },
};
