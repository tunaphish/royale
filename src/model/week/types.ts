import type { ActionKind } from '../battle/duel';

/**
 * The duel week (`docs/features/004-duel-week.md`): a Slay the Spire–style run through one
 * school week on the duel master's schedule, toward Saturday's duel. Everything here is plain data, so the
 * run goes straight into the save (`GameStateData.week`).
 */

/** What a slot holds. */
export type Activity = 'training' | 'elite' | 'event' | 'infirmary' | 'shop' | 'treasure';

/**
 * A session on the duel master's schedule: a run of activities over
 * consecutive slots, nothing more (a camp). Joined at its start or midway;
 * the rest of its slots then play in order, to its end.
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
  /** The chance of an empty slot before a session. */
  gap: number;
  /** The fewest sessions running wherever one ends: what the player picks between. */
  options: number;
  /** Weights for rolled activities. */
  weights: Record<Exclude<Activity, 'treasure' | 'shop'>, number>;
  /** Shops in the whole schedule, in slots of their own picked at random. */
  shops: number;
  /** Activities set before the roll, by slot, whatever covers it. */
  fixed: Record<number, Activity>;
  /** Slots before this have no elites or infirmary. */
  safeSlots: number;
  /** Slots with no infirmary (the one before Saturday's). */
  noInfirmary: number[];
};

/** A slot the player has played: what it was, and the session it was in. */
export type PlayedSlot = { activity: Activity; session: string };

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
  /** An event started it, and has said who it is. `relic`: it pays a relic and gold, nothing else; `full`: what its stakes pay. */
  event?: EventFight;
};

/** The fights an event can start: one HP bar for a relic, or a sparring-hard one that pays as sparring does. */
export type EventFight = 'relic' | 'full';

/** One thing a won fight gives, taken with a tap. */
export type RewardItem =
  | { kind: 'gold'; amount: number }
  | { kind: 'potion'; id: string }
  | { kind: 'relic'; id: string }
  /** Techniques to pick one from. */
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

/**
 * Named stances, one to pick (keys in `STANCES`). Sunday's becomes one of the
 * three the player has; midweek's is another stance, with the action in
 * `actions` (one for each on offer) in it.
 */
export type WeekStanceOffer = { kind: 'stance'; offer: string[]; actions?: string[] };

/** At the infirmary: heal, treat an injury, or upgrade an action. */
export type WeekInfirmary = { kind: 'infirmary' };

export type WeekPending = WeekFight | WeekReward | WeekShop | WeekStory | WeekStanceOffer | WeekInfirmary;

/**
 * A stance the player owns: its named stance (a key in `STANCES`; null: a
 * plain one), and its slots. An action in a slot is committed: it stays until
 * something empties it. An injury in a slot covers what's in it until it's treated.
 */
export type OwnedStance = {
  named: string | null;
  slots: (string | null)[];
  injuries: (string | null)[];
};

/** What can be done to a slot (`slotsFor` says which it can be done to). */
export type SlotOp = 'place' | 'empty' | 'treat' | 'transform' | 'upgrade' | 'copy' | 'burn' | 'give';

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
  /** Every stance the player owns, equipped or not. */
  stances: OwnedStance[];
  /** The three equipped, in order: indexes in `stances`. */
  equipped: number[];
  relics: string[];
  /** Potion IDs; at most `potionSlots`. */
  potions: string[];
  /** The chance of a potion after the next won fight. */
  potionChance: number;
  /** Extra choices on the next technique offer (a potion's). */
  insight: number;
  /** The session the player is in, or null between sessions. */
  session: string | null;
  /** Slots played, in order: the next slot to play is `played.length`. */
  played: PlayedSlot[];
  /** Something waiting on the player or the scene. */
  pending: WeekPending | null;
  /** Saturday's infirmary is done. */
  rested: boolean;
  /** Events played this run, so they don't repeat. */
  events: string[];
};

/** What a week reads besides the run: its content and tuning (`data/week`). */
export type WeekData = {
  tuning: WeekTuning;
  /** Every action, upgraded ones too. The ones that aren't are dealt as cards, the same one again and again. */
  techniques: Record<string, ActionCard>;
  /** Every injury. */
  injuries: Record<string, { name: string; description: string }>;
  /** Every named stance. `home`: which of the three it goes to when it's picked (it can be moved). */
  stances: Record<string, { name: string; description: string; home: number }>;
  relics: Record<string, RelicDef>;
  potions: Record<string, PotionDef>;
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
  /** The events: each plays at most once a run. */
  events: EventDef[];
  /** The loadout: every action the player starts with. */
  start: { hp: number; maxHp: number; gold: number; stances: (string | null)[][] };
};

/** An action as a card. */
export type ActionCard = {
  name: string;
  description: string;
  kind: ActionKind;
  /** The slot it goes in in a new stance, so what repeats is always in the same place. */
  slot: number;
  /** The upgraded action it becomes, or null if it's already one. */
  upgrade: string | null;
};

/** An event: its story, and what the player must have for it to come up. */
export type EventDef = { story: string; needs?: { gold?: number; injury?: boolean } };

export type WeekTuning = {
  /** Sunday opens on the duel master's story; without it, straight on the stances to pick from. */
  intro: boolean;
  /** Named stances offered on Sunday. */
  stanceOffer: number;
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
  /** Burning an action: a starting kind heals `heal`; another heals in full; an upgraded one raises max HP by `maxHp` too. */
  burn: { heal: number; maxHp: number };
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

/** Battle's word on a fight, handed back to the week (`returnTo`). */
export type WeekFightOutcome = { outcome: 'won' | 'lost' | 'fled'; hp: number };

/** What happened, for the scene to show: gold, things picked up, healing. */
export type WeekEvent =
  | { kind: 'gold'; amount: number }
  | { kind: 'heal'; amount: number }
  /** HP lost (an event's `add_hp` below 0). */
  | { kind: 'hurt'; amount: number }
  /** Max HP raised, or lowered (below 0). */
  | { kind: 'maxHp'; amount: number }
  | { kind: 'got'; what: 'technique' | 'relic' | 'potion' | 'injury'; id: string }
  /** Gone: a potion given away, an action burned or taken out, an injury treated. */
  | { kind: 'lost'; what: 'technique' | 'potion' | 'injury'; id: string };
