import type { MeetOption, NodeKind } from '../../model/royale/types';

/**
 * Every word the royale puts on screen. Placeholder wording. Views, the scene
 * and the model don't write English; they come here.
 */
export const ROYALE_TEXT = {
  title: 'The royale',

  /** What a node is called, once its contents are known. */
  node: {
    unknown: 'Unknown ground',
    kinds: { fauna: 'Fauna den', cache: 'Cache', event: 'Something odd', rest: 'Rest site', empty: 'Clearing' } satisfies Record<NodeKind, string>,
    emptyDen: 'Empty den',
    looted: 'Picked-over cache',
    marked: '(going dark)',
    out: '(dark)',
    final: '(final zone)',
    /** Which way a linked node lies on the map. */
    ways: { ahead: 'ahead', back: 'back', across: 'across' },
  },

  hud: {
    hp: 'HP',
    tick: (tick: number) => `Tick ${tick}`,
    left: (count: number) => `${count} left`,
    // this font has no ×
    potions: (count: number) => `Potions x${count}`,
    nextOut: (ticks: number) => `Next rest site goes dark in ${ticks}`,
    shrinking: (ticks: number) => `The final zone shrinks in ${ticks}`,
    outside: 'Outside the safe zone!',
  },

  /** Where the player is, at the top of the box. */
  here: (name: string) => `${name}.`,
  hidden: 'You are hidden.',

  actions: {
    move: 'Move…',
    whereTo: 'Where to? Tap a linked node on the map, or pick one.',
    go: 'Go',
    goCarefully: 'Go carefully',
    carefulNote: '(spots ambushes)',
    investigate: 'Investigate',
    scout: 'Scout around',
    hide: 'Hide',
    stay: 'Wait',
    rest: 'Rest',
    buy: (price: number) => `Buy a potion (${price}g)`,
    potion: 'Drink a potion',
    ticks: (ticks: number) => (ticks === 0 ? 'free' : ticks === 1 ? '1 tick' : `${ticks} ticks`),
    back: 'Back',
    continue: 'Continue',
  },

  meeting: {
    greets: (name: string) => `${name} is here.`,
    hostile: (name: string) => `${name} sees you, and draws.`,
    options: { fight: 'Fight', talk: 'Talk', tent: 'Visit their tent', bet: 'Make a bet', leave: 'Leave them be' } satisfies Record<MeetOption, string>,
    betNote: '(ELO if you place above them)',
    passing: (name: string) => `${name} walks right past your hiding place.`,
    ambush: 'Ambush them',
    letPass: 'Let them pass',
  },

  fight: {
    fauna: (name: string) => `A ${name.toLowerCase()} blocks the way.`,
    student: (name: string) => `You square up to ${name}.`,
    ambushedBy: (name: string) => `${name} leaps out of hiding!`,
    ambushing: (name: string) => `You catch ${name} off guard.`,
    start: 'Fight',
  },

  /** What an action did, for the box. */
  events: {
    moved: 'You make your way over.',
    movedCarefully: 'You pick your way over, slowly, eyes open.',
    stayed: 'You wait.',
    hid: 'You find cover and keep still.',
    scouted: (names: string[]) => (names.length === 0 ? 'You scout around. Nobody in sight.' : `You scout around. You spot ${names.join(', ')}.`),
    found: (what: string) => `You find ${what}.`,
    gold: (amount: number) => `${amount}g`,
    potion: 'a potion',
    nothing: 'You search, but find nothing.',
    rested: (hp: number) => `You rest. +${hp} HP.`,
    potionDrunk: (hp: number) => `You drink a potion. +${hp} HP.`,
    bought: 'You buy a potion.',
    zoneDamage: (hp: number) => `The dark bites: −${hp} HP.`,
    marked: 'A rest site flickers. It will go dark soon.',
    siteOut: 'A rest site goes dark.',
    shrunk: 'The final zone closes in on its rest site.',
    beatFauna: (gold: number) => `The beast falls. ${gold}g.`,
    beatStudent: (name: string, gold: number) => `${name} is out. You take ${gold}g.`,
    loot: (name: string) => `You take the ${name}.`,
    fled: (gold: number, hp: number) => `You get away, dropping ${gold}g. −${hp} HP.`,
    bet: (name: string) => `You bet ${name} you'll outlast them.`,
    passed: (name: string) => `${name} moves on without seeing you.`,
    left: (name: string) => `You leave ${name} be.`,
    talked: (name: string) => `${name}: “Not now. Watch your back.”`,
    event: (hp?: number, gold?: number) =>
      [hp ? `${hp > 0 ? '+' : '−'}${Math.abs(hp)} HP.` : '', gold ? `${gold > 0 ? '+' : '−'}${Math.abs(gold)}g.` : ''].filter(Boolean).join(' ') || 'Nothing comes of it.',
    out: 'You are out of the royale.',
  },

  notice: {
    title: 'A rest site goes dark. A notice rings out over the arena:',
    fallen: (names: string[]) => (names.length === 0 ? 'Nobody has fallen since the last.' : `Fallen: ${names.join(', ')}.`),
  },

  results: {
    title: 'The royale is over.',
    won: 'You are the last one standing.',
    placed: (placement: string, of: number) => `You placed ${placement} of ${of}.`,
    winner: (name: string) => `${name} won.`,
    elo: (change: string, total: number) => `ELO ${change}, now ${total}.`,
    eloParts: (bets: number, fled: number) => [bets ? `bets ${bets > 0 ? '+' : ''}${bets}` : '', fled ? `fleeing ${fled}` : ''].filter(Boolean).join(', '),
    gold: (change: number, total: number) => `Gold ${change >= 0 ? '+' : ''}${change}, now ${total}.`,
    injured: 'You were hurt badly. You lose the weekend to the infirmary.',
    loot: (names: string[]) => `Found: ${names.join(', ')}. (They vanish with the arena.)`,
    nextWeek: (week: number) => `On to week ${week}`,
  },

  /** What happened with a student, as the results say it. */
  history: {
    beaten: (name: string) => `You beat ${name}.`,
    'beat-you': (name: string) => `${name} beat you.`,
    fled: (name: string) => `You ran from ${name}.`,
    talked: (name: string) => `You talked with ${name}.`,
    tent: (name: string) => `You visited ${name}'s tent.`,
    bet: (name: string) => `You bet against ${name}.`,
  } as Record<string, (name: string) => string>,
};
