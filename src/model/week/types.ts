/**
 * The duel week (`docs/features/004-duel-week.md`): a Slay the Spire–style run through one
 * school week, toward Saturday's duel. Everything here is plain data, so the
 * run goes straight into the save (`GameStateData.week`).
 */

/** What a slot holds. */
export type Activity = 'training' | 'elite' | 'event' | 'infirmary' | 'shop' | 'treasure';

/** One slot on the week's map: a floor (`slot`, 0 is Monday morning, 14 Friday evening) and a lane (`column`). */
export type WeekNode = {
  id: string;
  slot: number;
  column: number;
  activity: Activity;
  /** The nodes one slot later that this one leads to. */
  next: string[];
};

/**
 * A stretch of the map with only one way through: an instructor's camp, or a
 * drop-in when it's one slot long. Joined as a whole; its nodes play in order.
 */
export type Camp = {
  id: string;
  /** Its nodes, in order. */
  nodes: string[];
  /** Who runs it (a key in the week's instructors); null for a drop-in. */
  instructor: string | null;
  /** The students who signed up (character keys): elites and training partners are drawn from them. */
  students: string[];
};

/** The finished week: what the rest of the game reads. How it was made stays in `generate.ts`. */
export type WeekMap = {
  nodes: Record<string, WeekNode>;
  camps: Camp[];
};

/** How generation is tuned (`data/week/tuning.ts`, "Generating the week" in the doc). */
export type GenerationTuning = {
  floors: number;
  columns: number;
  paths: number;
  /** The chance a path keeps its column when it can. */
  straight: number;
  /** Weights for rolled activities. */
  weights: Record<Exclude<Activity, 'treasure'>, number>;
  /** Activities set before the roll, by slot. */
  fixed: Record<number, Activity>;
  /** Slots before this have no elites or infirmary. */
  safeSlots: number;
  /** Slots with no infirmary (the one before Saturday's). */
  noInfirmary: number[];
};

/** A fight waiting to start: who, dressed as whom, for how many rounds. */
export type WeekFight = {
  kind: 'fight';
  /** A key in `ENEMIES`. */
  enemy: string;
  /** The student it's dressed as, if any. */
  dressAs: string | null;
  rounds: number;
  /** Training, an elite, or Saturday's duel. */
  stakes: 'training' | 'elite' | 'duel';
};

/** One thing a won fight gives, taken with a tap. */
export type RewardItem =
  | { kind: 'gold'; amount: number }
  | { kind: 'potion'; id: string }
  | { kind: 'relic'; id: string }
  /** Techniques or passives to pick one from. */
  | { kind: 'technique'; offer: string[] };

/** What a won fight gives: a list the player takes from one at a time, then leaves (what's left is skipped). */
export type WeekReward = {
  kind: 'reward';
  items: RewardItem[];
};

/** A shop's stock: what's left to buy, and at what price. */
export type ShopItem = { kind: 'technique' | 'relic' | 'potion'; id: string; price: number };
export type WeekShop = { kind: 'shop'; stock: ShopItem[] };

/** A story to play: an event, Sunday's reveal. */
export type WeekStory = { kind: 'story'; story: string };

/** Sunday's boons, one to pick. */
export type WeekBoon = { kind: 'boon'; offer: string[] };

export type WeekPending = WeekFight | WeekReward | WeekShop | WeekStory | WeekBoon;

/** Where the run is. */
export type WeekPhase = 'sunday' | 'week' | 'saturday' | 'won' | 'lost';

/** The run, saved after every step. */
export type WeekRun = {
  seed: number;
  map: WeekMap;
  /** Who the player duels on Saturday (a key in `ENEMIES`). */
  opponent: string;
  phase: WeekPhase;
  hp: number;
  maxHp: number;
  gold: number;
  /** Technique and passive IDs the player owns. */
  techniques: string[];
  relics: string[];
  /** Potion IDs; at most `potionSlots`. */
  potions: string[];
  /** The chance of a potion after the next won fight. */
  potionChance: number;
  /** Extra choices on the next technique offer (a potion's). */
  insight: number;
  /** The camp the player is in, or null between camps. */
  camp: string | null;
  /** Nodes played, in order: the last is where the player is. */
  done: string[];
  /** Something waiting on the player or the scene. */
  pending: WeekPending | null;
  /** Saturday's infirmary has healed. */
  rested: boolean;
  /** Events played this run, so they don't repeat. */
  events: string[];
};

/** What a week reads besides the run: its content and tuning (`data/week`). */
export type WeekData = {
  tuning: WeekTuning;
  techniques: Record<string, { name: string; description: string; passive: boolean }>;
  relics: Record<string, RelicDef>;
  potions: Record<string, PotionDef>;
  boons: Record<string, BoonDef>;
  instructors: Record<string, { name: string }>;
  /** Students who can sign up for camps (character keys). */
  students: string[];
  /** Enemies by stakes: who can be the opponent, elites, training before and after `hardFrom`. */
  enemies: { duel: string[]; elite: string[]; easy: string[]; hard: string[] };
  /** Event stories. */
  events: string[];
  start: { hp: number; gold: number; techniques: string[] };
};

export type WeekTuning = {
  generation: GenerationTuning;
  potionSlots: number;
  /** Training from this slot on draws from the hard pool. */
  hardFrom: number;
  gold: { training: [number, number]; elite: [number, number] };
  rounds: { training: number; elite: number; duel: number };
  offer: number;
  potionChance: { start: number; step: number };
  /** The infirmary heals this share of max HP. */
  infirmary: number;
  /** An event slot with every event played heals this much instead. */
  noEvents: number;
  shop: {
    techniques: number;
    relics: number;
    potions: number;
    prices: Record<ShopItem['kind'], [number, number]>;
  };
};

/** What a relic does: always on, from when it's picked up. */
export type RelicEffect =
  | { kind: 'maxHp'; amount: number }
  | { kind: 'healAfterFight'; amount: number }
  | { kind: 'goldAfterFight'; amount: number }
  | { kind: 'infirmary'; share: number }
  | { kind: 'shopDiscount'; share: number }
  | { kind: 'offer'; extra: number };

export type RelicDef = { name: string; description: string; effect: RelicEffect };

/** What drinking a potion does (outside fights, from the menu). */
export type PotionEffect =
  | { kind: 'heal'; amount: number }
  | { kind: 'healShare'; share: number }
  | { kind: 'maxHp'; amount: number }
  | { kind: 'insight'; extra: number };

export type PotionDef = { name: string; description: string; effect: PotionEffect };

/** What a Sunday boon gives. */
export type BoonEffect =
  | { kind: 'maxHp'; amount: number }
  | { kind: 'relic' }
  | { kind: 'gold'; amount: number }
  | { kind: 'technique' }
  | { kind: 'potions' };

export type BoonDef = { name: string; effect: BoonEffect };

/** Battle's word on a fight, handed back to the week (`returnTo`). */
export type WeekFightOutcome = { outcome: 'won' | 'lost' | 'fled'; hp: number };

/** What happened, for the scene to show: gold, things picked up, healing. */
export type WeekEvent =
  | { kind: 'gold'; amount: number }
  | { kind: 'heal'; amount: number }
  /** HP lost (an event's `add_hp` below 0). */
  | { kind: 'hurt'; amount: number }
  | { kind: 'maxHp'; amount: number }
  | { kind: 'got'; what: 'technique' | 'relic' | 'potion'; id: string };
