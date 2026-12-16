import type { DispositionBand } from '../disposition';

/**
 * The royale's shapes: its content (`RoyaleData`, from `data/royale/`) and a
 * run in progress (`RunState`), which is plain data and lives in the save.
 * The arena is the Old Campus (`docs/features/003-royale-arena.md`): hand-made places
 * joined by passages, lit or dark.
 */

/** The arena's four wings. Each goes dark at a bell, in a seeded order. */
export const WINGS = ['north', 'west', 'river', 'centre'] as const;
export type Wing = (typeof WINGS)[number];

/** How a place looks on the stage: as a school location does, for `#place` too. */
export type PlaceLook = {
  /** A file in images/backgrounds/, as `#bg` takes it. */
  background: string;
  /** A mood from data/lighting.ts, while the place is lit. */
  mood?: string;
  /** Light FX from data/fx.ts that play while the place is lit. */
  fx?: string[];
  /** An image over the place, as `#foreground` takes it. */
  foreground?: string;
  /** Sounds that loop while a storylet plays there. */
  ambience?: { sound: string; volume: number }[];
};

export type ArenaPlace = {
  name: string;
  wing: Wing;
  /** Where it's drawn on the arena map, as fractions of the map's box. */
  map: [number, number];
  look: PlaceLook;
};

/** A way between two places. Secret ones show only once the player knows them, and are always dark. */
export type Passage = {
  id: string;
  between: [string, string];
  /** A knowledge key (`GameState.knowledge`): hidden until it's known. */
  secret?: string;
};

export type Arena = {
  places: Record<string, ArenaPlace>;
  passages: Passage[];
};

/** A student's thread with the player, for the run: what they did to each other. */
export const THREADS = ['owes-you', 'grudge', 'ally', 'wary'] as const;
export type Thread = (typeof THREADS)[number];

/**
 * - `signature`: always at its place, once a run (the chapel's rest, the bell tower's lookout).
 * - `pool`: dealt to places each run (searching, a beast's den).
 * - `situation`: dealt to places each run, with a student in it, drawn when the player arrives.
 * - `payoff`: replaces a situation when a thread with a student is ready.
 * - `final`: the last fight, at the final place.
 */
/**
 * `arrival` isn't dealt to a place: it's a student walking in on the player
 * after a beat (`pickArrival`), wherever they are.
 */
export type StoryletKind = 'signature' | 'pool' | 'situation' | 'payoff' | 'final' | 'arrival';

export type StoryletDef = {
  kind: StoryletKind;
  /** Its story (`assets/scripts/stories`). Situations get `them` set to the student. */
  story: string;
  /** The story brings the student on stage itself (`#enter them`), instead of them being there from the start. */
  enters?: boolean;
  /** Signature: its place. Pool and situations: where they can be dealt; anywhere if left out. */
  places?: string[];
  /** Situations: the bands a student must be in to fit. Any, if left out. */
  bands?: DispositionBand[];
  /** Payoffs: the thread they need. */
  thread?: Thread;
  /** Shown only once the player knows this. */
  knows?: string;
};

export type Tuning = {
  /** Everyone's HP at the start; the player's is the battle's `PLAYER_HEALTH`. */
  studentHp: number;
  /** Share of the passages lit each week. */
  litShare: number;
  /** The chance a student walks in on the player after a storylet's beat. */
  arrival: number;
  /** Beats between bells. There are as many bells as wings. */
  bellEvery: number;
  /** Students still standing after each bell, off-screen falls included. */
  standing: number[];
  dark: {
    /** HP lost at the end of each beat spent in a dark place. */
    beat: number;
    /** HP lost crossing a dark passage. */
    passage: number;
    /** Odds something comes at the player out of the dark, arriving at a dark place. */
    beast: number;
  };
  /** Pool storylets dealt to each place without a situation: odds of one. */
  poolChance: number;
  /** Places dealt a situation each run. */
  situations: number;
  /** A thread's payoff can't come sooner than this many beats after it opened. */
  payoffAfter: number;
  potion: { heal: number };
  /** HP an off-screen winner loses. */
  winnerLoss: [number, number];
  /** Gold a beaten student carries. */
  studentGold: [number, number];
  flee: { elo: number; goldShare: number; hpShare: number };
  /** ELO for each place, 1st first. Its length is the royale's size. */
  placementElo: number[];
  /** ELO won or lost on each bet. */
  bet: number;
  /** Losing to a student: injured if the last blow was this big, or on this roll (the winner's choice, for now). */
  injury: { lastBlow: number; chance: number; slots: number };
  /** Disposition change from beating a student. */
  beatDisposition: number;
};

export type FaunaDef = {
  /** Key in `data/enemies`'s `ENEMIES`. */
  enemy: string;
  gold: [number, number];
  /** Odds it drops a new reward. */
  rewardChance: number;
};

export type LootDef = { name: string };

export type RoyaleData = {
  tuning: Tuning;
  /** The stories every place plays: arriving (a line for where the player is) and a bell. */
  /** The run's own stories: being brought in, arriving, a bell, the news (what happened, a fight about to start), a picked way, the results. */
  stories: { intro: string; arrive: string; bell: string; news: string; way: string; results: string };
  arena: Arena;
  storylets: Record<string, StoryletDef>;
  fauna: Record<string, FaunaDef>;
  relics: Record<string, LootDef>;
  /** The reward that will replace cards. Picked up and listed; does nothing yet. */
  rewards: Record<string, LootDef>;
  /** Who takes part, besides the player. */
  students: string[];
};

/** A student in the run. They have no place in the PoC: the director puts them in situations. */
export type RunStudent = {
  hp: number;
  /** Set when they're out. */
  out?: { beat: number; by: string };
};

export type Enemy = { kind: 'fauna'; fauna: string } | { kind: 'student'; student: string };

/** A storylet at a place this run: `<place>:<storylet>`. */
export type Dealt = string;

/** Something waiting on the player before the map comes back. */
export type Pending =
  /** A storylet playing, or about to: from the top, or its `after` knot once a fight it started is over. */
  | {
    kind: 'storylet'; dealt: Dealt; student?: string; after?: boolean;
    /** An arrival: who was caught off guard, the player (`you`) or the student (`them`). */
    offGuard?: 'you' | 'them';
  }
  /** A fight in Battle; reloading starts it over. `from` is the storylet that started it, whose `after` knot plays next. */
  | { kind: 'fight'; enemy: Enemy; ambush?: 'you' | 'them'; from?: { dealt: Dealt; student?: string } };

/** What a fight in Battle came to. */
export type FightOutcome = {
  outcome: 'won' | 'lost' | 'fled';
  /** The player's HP at the end. */
  hp: number;
  /** The biggest blow the player took last, for injury. */
  lastBlow: number;
};

/** Something that happened with a student, for history and the results. */
export type RunHistory = { student: string; event: string };

/** A bell: who fell since the last, and what goes dark at the next (a wing, or everything but the final place). */
export type Notice = { bell: number; fallen: string[]; next: Wing | 'final' | null };

export type RunState = {
  seed: number;
  week: number;
  beat: number;
  /** Passages lit this week. */
  lit: string[];
  /** Wings in the order they go dark; the last is the final place's, and goes dark around it at the last bell. */
  order: Wing[];
  /** Bells rung so far. */
  bells: number;
  /** Where the last of it happens: shown once the last bell has rung. */
  finalPlace: string;
  you: { place: string; hp: number; maxHp: number; out?: { beat: number; by: string } };
  students: Record<string, RunStudent>;
  /** Everyone out, in the order they fell: the player is `you`. */
  fallen: string[];
  /** Threads with students, and the beat each opened. */
  threads: Record<string, { kind: Thread; beat: number }>;
  /** Storylets at each place this run, by storylet ID. */
  dealt: Record<string, string[]>;
  /** Who is in each situation or payoff, once the player has arrived where it is. */
  cast: Record<Dealt, string>;
  /** Storylets played this run. */
  played: Dealt[];
  /** Students met in a situation this run. */
  met: string[];
  /** Places visited this run. */
  visited: string[];
  loot: { potions: number; relics: string[]; rewards: string[] };
  bets: string[];
  fled: number;
  injured: boolean;
  /** What happened with students, in order. Also written to the game's history as it happens. */
  history: RunHistory[];
  /** Gold when the run started, to show what it came to. */
  goldStart: number;
  /** The royale's intro (being brought in) has played: it plays once, before the first place. */
  introduced: boolean;
  /** Bells waiting to be shown. */
  notices: Notice[];
  /** How much of `fallen` bells have already told. */
  noticed: number;
  /** How the last fight went, for `fight_result()` in a storylet's `after` knot. */
  lastFight: FightOutcome['outcome'] | null;
  pending: Pending | null;
};

/** The game state a run reads and writes as it goes. `GameState` has all of it. */
export interface RunGameState {
  readonly gold: number;
  addGold(amount: number): void;
  disposition(student: string): number;
  addDisposition(student: string, amount: number): void;
  addHistory(student: string, event: string): void;
  /** Arena knowledge, kept across weeks. */
  knows(key: string): boolean;
}

export type RunContext = { data: RoyaleData; state: RunGameState };

/** What happened, for the message box. Never shows numbers but HP and gold. */
export type RunEvent =
  | { kind: 'moved'; to: string; dark: boolean }
  | { kind: 'darkToll'; hp: number }
  | { kind: 'bell'; bell: number }
  | { kind: 'potion'; hp: number }
  | { kind: 'beatFauna'; gold: number; reward?: string }
  | { kind: 'beatStudent'; student: string; gold: number; relic?: string; reward?: string }
  | { kind: 'fled'; gold: number; hp: number }
  | { kind: 'ambushed' }
  | { kind: 'final'; student: string }
  | { kind: 'out'; by: string };
