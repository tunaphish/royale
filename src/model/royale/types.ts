/**
 * The royale's shapes: its content (`RoyaleData`, from `data/royale/`) and a
 * run in progress (`RunState`), which is plain data and lives in the save.
 */

/** What a node holds. Rest sites are the safe zones; the rest are rolled from `nodeShares`. */
export type NodeKind = 'fauna' | 'cache' | 'event' | 'rest' | 'empty';

export type MapNode = {
  id: string;
  row: number;
  col: number;
  /** Where it's drawn, as fractions of the map's box. */
  x: number;
  y: number;
  kind: NodeKind;
  /** Fauna nodes: which creature (`RoyaleData.fauna`). */
  fauna?: string;
  /** Event nodes: which event (`RoyaleData.events`). */
  event?: string;
};

/** Generated once per run and stored with it, so a data change can't reshuffle a run in progress. */
export type RoyaleMap = {
  nodes: Record<string, MapNode>;
  /** Links between nodes; moves go both ways. */
  links: [string, string][];
};

export type Tuning = {
  /** Rows of nodes, top to bottom. */
  rows: number;
  /** Nodes in a row, picked from this range. */
  perRow: [number, number];
  /** Odds a row's neighbouring nodes are linked too. */
  rowLinkChance: number;
  /** Odds a node gets a second link down. */
  extraLinkChance: number;
  restSites: number;
  /** How the nodes that aren't rest sites are shared out. */
  nodeShares: Record<'fauna' | 'cache' | 'event' | 'empty', number>;
  /** Everyone's HP at the start; the player's is the battle's `PLAYER_HEALTH`. */
  studentHp: number;
  zones: {
    /** The tick the first rest site is marked. */
    firstMark: number;
    /** Ticks between marks. */
    every: number;
    /** Ticks from being marked to going out. */
    warning: number;
    /** The tick the final zone shrinks to its rest site alone. */
    shrinkAt: number;
    /** Damage per tick outside the safe zone, plus `perSiteOut` for each rest site gone. */
    damage: number;
    perSiteOut: number;
  };
  /** Healing at a rest site, as a share of max HP. */
  rest: number;
  potion: { heal: number; price: number };
  /** The first try on a node; each repeat halves the odds. */
  investigate: { odds: number; cacheOdds: number; gold: [number, number]; cacheGold: [number, number] };
  flee: { elo: number; goldShare: number; hpShare: number };
  /** ELO for each place, 1st first. Its length is the royale's size. */
  placementElo: number[];
  /** ELO won or lost on each bet. */
  bet: number;
  /** Losing to a student: injured if the last blow was this big, or on this roll (the winner's choice, for now). */
  injury: { lastBlow: number; chance: number; slots: number };
  /** Off-screen students. */
  sim: {
    /** Odds a student in the safe zone wanders off to a linked node. */
    wander: number;
    /** Odds a student who stays hides. */
    hide: number;
    /** HP the winner of an off-screen fight loses. */
    winnerLoss: [number, number];
    /** Gold a beaten student carries. */
    gold: [number, number];
  };
  /** Disposition change from beating a student. */
  beatDisposition: number;
};

export type FaunaDef = {
  /** Key in `data/battle.ts`'s `ENEMIES`. */
  enemy: string;
  gold: [number, number];
  /** Odds it drops a new reward. */
  rewardChance: number;
};

export type LootDef = { name: string };

/** A node event: a story, then what it does. */
export type EventDef = {
  story: string;
  hp?: number;
  gold?: number;
  potions?: number;
};

/** A student's royale scenes, by story key. Without `talk` they get a stock line; without `tent` there's no tent to visit. */
export type EncounterDef = { talk?: string; tent?: string };

export type RoyaleData = {
  tuning: Tuning;
  fauna: Record<string, FaunaDef>;
  relics: Record<string, LootDef>;
  /** The reward that will replace cards. Picked up and listed; does nothing yet. */
  rewards: Record<string, LootDef>;
  events: Record<string, EventDef>;
  encounters: Record<string, EncounterDef>;
  /** Who takes part, besides the player. */
  students: string[];
};

/** A student in the run. The player is `RunState.you`. */
export type RunStudent = {
  node: string;
  hp: number;
  hidden: boolean;
  /** Set when they're out. */
  out?: { tick: number; by: 'you' | 'zone' | string };
};

/** What can be done with a student met on the map. `leave` is added unless they're Hostile. */
export type MeetOption = 'fight' | 'talk' | 'tent' | 'bet' | 'leave';

export type Enemy = { kind: 'fauna'; fauna: string } | { kind: 'student'; student: string };

/** Something waiting on the player before the map comes back. */
export type Pending =
  /** Met a student: the options drawn for them. */
  | { kind: 'meeting'; student: string; options: MeetOption[] }
  /** You're hidden and a student walked in: ambush them, or let them pass. */
  | { kind: 'passing'; student: string }
  /** A fight in Battle; reloading starts it over. */
  | { kind: 'fight'; enemy: Enemy; ambush?: 'you' | 'them' }
  /** A story: a talk or tent with a student, or a node's event. */
  | { kind: 'scene'; story: string; student?: string; scene: 'talk' | 'tent' | 'event'; event?: string };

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

export type RunState = {
  seed: number;
  week: number;
  tick: number;
  map: RoyaleMap;
  /** Rest sites in the order they go out (all but the final one), with when. */
  zones: { site: string; markedAt: number; outAt: number }[];
  /** The last rest site, the final zone. */
  final: string;
  /** Known from intel (`match-rules`), or once it's the only one left. */
  finalKnown: boolean;
  you: { node: string; hp: number; maxHp: number; hidden: boolean; out?: { tick: number; by: string } };
  students: Record<string, RunStudent>;
  /** Everyone out, in the order they fell: the player is `you`. */
  fallen: string[];
  /** Nodes whose contents the player knows (visited, scouted, intel). */
  known: Record<string, true>;
  /** Nodes scouted, and students spotted, this tick: who's there shows. */
  seen: { tick: number; nodes: string[]; students: string[] };
  /** Fauna beaten, caches and events used up. */
  emptied: Record<string, true>;
  /** Investigate tries per node. */
  investigated: Record<string, number>;
  /** Students the player left alone where they are; met again once either moves. */
  parted: string[];
  /** Talks and tents already had this run, as `talk:<student>`. */
  done: string[];
  loot: { potions: number; relics: string[]; rewards: string[] };
  bets: string[];
  fled: number;
  injured: boolean;
  /** What happened with students, in order. Also written to the game's history as it happens. */
  history: RunHistory[];
  /** Gold when the run started, to show what it came to. */
  goldStart: number;
  /** Notices waiting to be shown: who fell since the last one, as a rest site goes out. */
  notices: { site: string; fallen: string[] }[];
  /** How much of `fallen` notices have already told. */
  noticed: number;
  pending: Pending | null;
};

/** The game state a run reads and writes as it goes. `GameState` has all of it. */
export interface RunGameState {
  readonly gold: number;
  addGold(amount: number): void;
  disposition(student: string): number;
  addDisposition(student: string, amount: number): void;
  addHistory(student: string, event: string): void;
  knowsIntel(intel: string): boolean;
}

export type RunContext = { data: RoyaleData; state: RunGameState };

/** What an action did, for the message box. Never shows numbers but HP and gold. */
export type RunEvent =
  | { kind: 'moved'; to: string; careful: boolean }
  | { kind: 'stayed' }
  | { kind: 'hid' }
  | { kind: 'scouted'; students: string[] }
  | { kind: 'found'; gold?: number; potion?: boolean; relic?: string; reward?: string }
  | { kind: 'nothing' }
  | { kind: 'rested'; hp: number }
  | { kind: 'potion'; hp: number }
  | { kind: 'bought' }
  | { kind: 'zoneDamage'; hp: number }
  | { kind: 'marked'; site: string }
  | { kind: 'siteOut'; site: string }
  | { kind: 'shrunk' }
  | { kind: 'beatFauna'; gold: number; reward?: string }
  | { kind: 'beatStudent'; student: string; gold: number; relic?: string; reward?: string }
  | { kind: 'fled'; gold: number; hp: number }
  | { kind: 'bet'; student: string }
  | { kind: 'passed'; student: string }
  | { kind: 'left'; student: string }
  | { kind: 'talked'; student: string }
  | { kind: 'event'; hp?: number; gold?: number; potions?: number }
  | { kind: 'out'; by: string };
