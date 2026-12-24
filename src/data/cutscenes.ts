/** A scene that plays itself before a fight, in time with the fight's song. */
export interface CutsceneDef {
  /** In audio/music: the fight's song too, instead of the enemy's own. */
  song: string;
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
  alive: { song: 'alive', dropMs: 19200, story: 'rena-alive', background: 'forest' },
};

/** The main menu's Rena: her lessons, then her fight and the scene before it. */
export const RENA_STORY = { storyKey: 'rena-lessons', next: { scene: 'Battle', data: { enemy: 'rena', cutscene: 'alive' } } };
