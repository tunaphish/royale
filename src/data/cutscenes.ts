/** A scene that plays itself before a fight, in time with the fight's song. */
export interface CutsceneDef {
  /** In audio/music: the fight's song too, instead of the enemy's own. */
  song: string;
  /** How long the scene goes on before its song starts, in ms: its `#at`s there are below 0. */
  leadMs?: number;
  /** How long the song takes to fade in, in ms. Default: it starts at full volume. */
  fadeInMs?: number;
  /** Where the song drops, in ms: the fight starts on it, and its opening (`OPENING`) is timed to end there. */
  dropMs: number;
  /**
   * An ink story whose `#at` tags are times in the song. From its top it's the
   * scene; its knots `round_2`… are the talk between HP bars, and `won`, `lost`
   * and `fled` how the fight ends.
   */
  story: string;
  /** In images/backgrounds: where it happens, the fight included. */
  background: string;
}

/** Fights with a scene before them, by the `cutscene` a fight starts with (`BattleData`). */
export const CUTSCENES: Record<string, CutsceneDef> = {
  /** Rena, no longer going slow. Behind the house, where she taught you (`rena-lessons.ink`). */
  alive: { song: 'alive', leadMs: 4700, fadeInMs: 1100, dropMs: 19200, story: 'rena-alive', background: 'forest' },
};

/** The main menu's Rena: the scene before her fight, and the fight. */
export const RENA_FIGHT = { enemy: 'rena', cutscene: 'alive' };
