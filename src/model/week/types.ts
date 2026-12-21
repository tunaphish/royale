/**
 * The duel week (`docs/features/004-duel-week.md`): a Slay the Spire–style run through one
 * school week on the duel master's schedule, toward Saturday's duel. Everything here is plain data, so the
 * run goes straight into the save (`GameStateData.week`).
 */

/** What a slot holds. */
export type Activity = 'training' | 'elite' | 'event' | 'infirmary' | 'shop' | 'treasure';

/**
 * A session on the duel master's schedule: a run of activities over
 * consecutive slots, nothing more. Joined as a whole; its slots play in order.
 */
export type Session = {
  id: string;
  /** Its first slot: 0 is Monday morning, 14 Friday evening. */
  start: number;
  /** One per slot, in order from `start`. */
  activities: Activity[];
};

/** The finished week: what the rest of the game reads. How it was made stays in `generate.ts`. */
export type WeekSchedule = { sessions: Session[] };

/** How the schedule is generated (`data/week/tuning.ts`, "The duel master's schedule" in the doc). */
export type ScheduleTuning = {
  /** Monday morning to Friday evening. */
  slots: number;
  /** Rows of sessions laid over the week side by side: how many can run at once. */
  lanes: number;
  /** A session's length in slots, lowest and highest. */
  length: [number, number];
  /** The chance of an empty slot before a session (after a lane's first). */
  gap: number;
  /** Lanes after the first start up to this many slots late. */
  stagger: number;
  /** Weights for rolled activities, in sessions and dead slots alike. */
  weights: Record<Exclude<Activity, 'treasure'>, number>;
  /** Activities set before the roll, by slot, whatever covers it. */
  fixed: Record<number, Activity>;
  /** Slots before this have no elites or infirmary. */
  safeSlots: number;
  /** Slots with no infirmary (the one before Saturday's). */
  noInfirmary: number[];
};

/** A slot the player has played: what it was, and the session it was in (null for a dead slot). */
export type PlayedSlot = { activity: Activity; session: string | null };

/** A fight waiting to start: who, dressed as whom, for how many rounds. Training is against beasts; sparring (`elite`) against a student. */
export type WeekFight = {
  kind: 'fight';
  /** A key in `ENEMIES`. */
  enemy: string;
  /** The student it's dressed as, if any. */
  dressAs: string | null;
  rounds: number;
  /** Training, sparring, or Saturday's duel. */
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
  /** The week's duel master (a key in the week's duel masters). */
  master: string;
  schedule: WeekSchedule;
  /** Who the player duels on Saturday (a key in `ENEMIES`). */
  opponent: string;
  phase: WeekPhase;
  hp: number;
  maxHp: number;
  gold: number;
  /** Technique and passive IDs the player owns. */
  techniques: string[];
  /** The player's loadout: three stances of four slots, action IDs (null: empty), set in the menu's Loadout tab. */
  stances: (string | null)[][];
  relics: string[];
  /** Potion IDs; at most `potionSlots`. */
  potions: string[];
  /** The chance of a potion after the next won fight. */
  potionChance: number;
  /** Extra choices on the next technique offer (a potion's). */
  insight: number;
  /** The session the player has joined (it may not have started yet: the slots before it are dead), or null between sessions. */
  session: string | null;
  /** Slots played, in order: the next slot to play is `played.length`. */
  played: PlayedSlot[];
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
  /** The actions every player has (Battle's basics): they can go in any stance's slots without being found. */
  basics: Record<string, { name: string; description: string }>;
  relics: Record<string, RelicDef>;
  potions: Record<string, PotionDef>;
  boons: Record<string, BoonDef>;
  /** Who can be the week's duel master: their character, and the Sunday story that introduces them. */
  masters: Record<string, { character: string; sunday: string }>;
  /** Students who can be sparred with (character keys): one with a fight of its own (`ENEMIES`) fights as itself. */
  students: string[];
  /**
   * Enemies by stakes: who can be the opponent, the beasts training is
   * against, and the fights students without one of their own fight as, dressed as them.
   */
  enemies: { duel: string[]; training: string[]; sparring: string[] };
  /** Students with a fight of their own (keys in `ENEMIES`). */
  fighters: string[];
  /** Event stories. */
  events: string[];
  start: { hp: number; gold: number; techniques: string[]; stances: (string | null)[][] };
};

export type WeekTuning = {
  schedule: ScheduleTuning;
  potionSlots: number;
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

/** `icon` is what the HUD shows (a default if left out). */
export type RelicDef = { name: string; description: string; effect: RelicEffect; icon?: string };

/** What drinking a potion does (outside fights, from its icon on the HUD). */
export type PotionEffect =
  | { kind: 'heal'; amount: number }
  | { kind: 'healShare'; share: number }
  | { kind: 'maxHp'; amount: number }
  | { kind: 'insight'; extra: number };

/** `icon` is what the HUD shows (a default if left out). */
export type PotionDef = { name: string; description: string; effect: PotionEffect; icon?: string };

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
