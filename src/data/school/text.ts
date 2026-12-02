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

  /** At a place, and the list of places. */
  place: {
    isHere: (name: string, role?: string) => (role ? `${name} is here, ${role}.` : `${name} is here.`),
    nobodyHere: 'Nobody else is here.',
    hangOut: (name: string) => `Hang out with ${name}`,
    free: '(free)',
    goElsewhere: 'Go somewhere else…',
    whereTo: 'Where to?',
    closed: '(closed)',
  },

  /** Going up to a student: what the box says after their greeting. */
  meeting: {
    star: (name: string) => `★ You feel your bond with ${name} is about to deepen.`,
    notYet: (name: string) => `You don't think your bond with ${name} will deepen yet.`,
    cold: (name: string) => `${name} doesn't seem to want company right now.`,
    hostile: (name: string) => `${name} turns away from you.`,
  },

  /** What a student says to a gift, by how much they like it. */
  gift: {
    loved: 'I love it!',
    liked: 'Oh. Thanks.',
    hated: '...Why would you give me this?',
    give: (name: string, item: string) => `Give ${name} the ${item}`,
  },

  /** Stock lines for what changed, when an effect has no `line` of its own. Never numbers: the animations show those. */
  changes: {
    likesMore: (name: string) => `${name} seems to like you a little more.`,
    wontForget: (name: string) => `${name} won't forget this.`,
    mood: (name: string, mood: string) => `${name} is ${mood}.`,
    moodGone: (name: string, mood: string) => `${name} is no longer ${mood}.`,
    goldIn: 'You pocket a few coins.',
    goldOut: 'You hand over a few coins.',
    itemIn: (item: string) => `You got a ${item}.`,
    itemOut: (item: string) => `You hand over the ${item}.`,
    intel: (intel: string) => `You learned about ${intel}.`,
    lostSlots: (slots: string) => `You lose ${slots}.`,
    history: (name: string, event: string) => `${name} won't forget being ${event}.`,
    bond: (name: string) => `You and ${name} grow a little closer.`,
    /** After a scene that changed nothing, when there's still a gift to give. */
    nothing: 'Nothing much came of it.',
  },

  /** Social stats going up: the box's line, and the banner over the stage. */
  stats: {
    nerve: { gain: 'You feel a little braver.', rank: 'Your nerve has grown. Few things scare you now.' },
    wit: { gain: 'You feel a little sharper.', rank: 'Your wit has grown. Ideas come quicker now.' },
    charm: { gain: 'You feel a little more charming.', rank: 'Your charm has grown. People lean in when you talk.' },
  } satisfies Record<SocialStat, { gain: string; rank: string }>,
  banner: {
    up: (stat: string) => `${stat} up!`,
    rank: (stat: string, rank: number) => `${stat} rank ${rank}!`,
  },

  /** Choices that move on. */
  continue: 'Continue',
  back: 'Back',
  toFriday: 'On to Friday',

  /** Thursday night and Friday. */
  friday: {
    briefing: 'The night before the royale. What you know about Friday:',
    blind: 'Nothing. You go in blind.',
    toRoyale: 'To the royale',
    resultsTitle: 'Friday: the royale. (Placeholder results until the royale exists.)',
    results: (placement: string, of: number, elo: string, total: number, gold: number) =>
      `You placed ${placement} of ${of}. ELO ${elo}, now ${total}. Gold +${gold}.`,
    history: (name: string, event: string) => `${name} won't forget: ${event}.`,
    nextWeek: (week: number) => `On to week ${week}`,
  },

  /** The menu's tabs. */
  menu: {
    open: 'Menu',
    close: 'Close menu',
    tabs: { status: 'Status', constellation: '★ Stars', students: 'Students', settings: 'Settings' },
    /** Friday on the week strip. */
    royaleDay: 'Fri',
    gold: 'Gold',
    elo: 'ELO',
    maxRank: 'max',
    toGo: (points: number) => `${points} to go`,
    bag: 'Bag',
    emptyBag: 'Nothing.',
    friday: 'Known about Friday',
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
    noMood: 'No particular mood.',
    moodFor: (mood: string, slots: number) => `${mood} (${slots} slot${slots === 1 ? '' : 's'})`,
    noHistory: 'Nothing between you yet.',
    history: (week: number, event: string) => `Wk ${week}: won't forget: ${event}`,
    quit: 'Save and quit to the main menu',
  },
};
