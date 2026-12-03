import type { DispositionBand } from '../../model/disposition';
import type { SocialStat } from '../../model/socialStats';

/**
 * Every word School puts on screen that isn't a piece of content's own (a
 * place's name, an effect's `line`, a student's greeting): stock narration,
 * labels, choices and the menu. Edit wording here. Names come in already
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

  /** The campus map, where every day starts. */
  map: {
    whereTo: 'Where to?',
    goHere: 'Go here?',
    yes: 'Yes',
    no: 'No',
  },

  /** At a place, and the list of places. */
  place: {
    isHere: (name: string, role?: string) => (role ? `${name} is here, ${role}.` : `${name} is here.`),
    nobodyHere: 'Nobody else is here.',
    hangOut: (name: string) => `Hang out with ${name}`,
    askHangOut: 'Hang out?',
    free: '(free)',
    goElsewhere: 'Go somewhere else…',
    closed: '(closed)',
  },

  /** Going up to a student: what the box says after their greeting. */
  meeting: {
    star: (name: string) => `★ You feel your bond with ${name} is about to deepen.`,
    notYet: (name: string) => `You don't think your bond with ${name} will deepen yet.`,
    cold: (name: string) => `${name} doesn't seem to want company right now.`,
    hostile: (name: string) => `${name} turns away from you.`,
  },

  /** What a student says to a gift, by how much they like it. Gifts are paused: nothing offers them for now. */
  gift: {
    loved: 'I love it!',
    liked: 'Oh. Thanks.',
    hated: '...Why would you give me this?',
  },

  /** Stock lines for what changed, when an effect has no `line` of its own. Never numbers: the animations show those. */
  changes: {
    likesMore: (name: string) => `${name} seems to like you a little more.`,
    wontForget: (name: string) => `${name} won't forget this.`,
    goldIn: 'You pocket a few coins.',
    goldOut: 'You hand over a few coins.',
    itemIn: (item: string) => `You got a ${item}.`,
    itemOut: (item: string) => `You hand over the ${item}.`,
    intel: (intel: string) => `You learned about ${intel}.`,
    lostSlots: (slots: string) => `You lose ${slots}.`,
    history: (name: string, event: string) => `${name} won't forget being ${event}.`,
    bond: (name: string) => `You and ${name} grow a little closer.`,
  },

  /** Social stats going up: the box's stock line, and the banner over the stage. */
  stats: {
    nerve: { gain: 'You feel a little braver.' },
    wit: { gain: 'You feel a little sharper.' },
    charm: { gain: 'You feel a little more charming.' },
  } satisfies Record<SocialStat, { gain: string }>,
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

  /** Choices that move on. */
  continue: 'Continue',
  back: 'Back',

  /** Thursday night and Friday. */
  friday: {
    briefing: 'The night before the royale. What you know about Friday:',
    blind: 'Nothing. You go in blind.',
    toRoyale: 'To the royale',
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
