import type { DispositionBand } from '../../model/disposition';

/**
 * Every word School puts on screen outside its stories: labels, menus,
 * banners and cards. Anything said in the message box (greetings, places'
 * descriptions, the Friday briefing, "Hang out?") is ink. Edit wording here. Names come in already
 * written out ("Rena", "The Thief"). Placeholder wording throughout.
 */
export const SCHOOL_TEXT = {
  /** Disposition bands, as the menu and faces name them. */
  bands: {
    hostile: 'Hostile',
    cold: 'Cold',
    neutral: 'Neutral',
    warm: 'Warm',
    close: 'Close',
  } satisfies Record<DispositionBand, string>,

  /** The campus map, where every day starts. A place's description, and "Go here?", are its story (`place-<id>.ink`). */
  map: {
    whereTo: 'Where to?',
  },

  /** At a place, and the list of places. */
  place: {
    isHere: (name: string, role?: string) => (role ? `${name} is here, ${role}.` : `${name} is here.`),
    nobodyHere: 'Nobody else is here.',
    hangOut: (name: string) => `Hang out with ${name}`,
    free: '(free)',
    goElsewhere: 'Go somewhere else…',
    closed: '(closed)',
  },


  /** What a student says to a gift, by how much they like it. Gifts are paused: nothing offers them for now. */
  gift: {
    loved: 'I love it!',
    liked: 'Oh. Thanks.',
    hated: '...Why would you give me this?',
  },


  /** Social stats going up: the banner over the stage. */
  banner: {
    up: (stat: string) => `${stat} up!`,
    rank: (stat: string, rank: number) => `${stat} rank ${rank}!`,
  },

  /** Transition cards: between days, and between what happens in a day (placeholder wording). */
  card: {
    later: 'Afternoon',
  },

  /** A star lighting: the banner over the stage. */
  rankUp: (name: string) => `★ Your bond with ${name} deepened!`,

  /** The card between days. */
  day: {
    untilRoyale: (days: number) =>
      days === 1 ? 'The royale is tomorrow.' : `${['Two', 'Three', 'Four', 'Five', 'Six', 'Seven'][days - 2] ?? days} days until the royale.`,
  },


  /** The menu's tabs. */
  menu: {
    open: 'Menu',
    close: 'Close menu',
    tabs: { status: 'Status', bag: 'Bag', intel: 'Intel', constellation: '★ Stars', students: 'Students', settings: 'Settings' },
    elo: 'ELO',
    maxRank: 'max',
    toGo: (points: number) => `${points} to go`,
    emptyBag: 'Your bag is empty.',
    friday: 'What you know about Friday:',
    nothingKnown: 'Nothing yet.',
    constellation: 'The constellation. Tap a star: bright ones are lit, outlined ones are still ahead.',
    unknownStar: '???',
    starLit: 'lit',
    starNotYet: 'not yet',
    pickStudent: 'Pick a student to see where you stand with them.',
    foundAt: (place: string, around: boolean) => `Found at: ${place}${around ? '' : ' (not there now)'}`,
    stars: 'Stars',
    starsLit: (total: number) => `of ${total} lit`,
    bond: 'Bond',
    noHistory: 'Nothing between you yet.',
    history: (week: number, event: string) => `Wk ${week}: won't forget: ${event}`,
    quit: 'Save and quit to the main menu',
  },
};
