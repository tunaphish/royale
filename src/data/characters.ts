import type { Voice } from '../model/blip';

/**
 * Voices: the blip played on every letter as a line types out (`Voice` and
 * `SynthBlip` in `model/blip.ts`). Each speaker has one steady sound, so
 * they're recognisable by ear.
 *
 * - A character's lines (`thief: ...`) use their `voice`, below.
 * - The player's lines (`you: ...`) and narration use PLAYER_VOICE.
 * - A line can pick a voice with `#voice <key>` (`player`, `default` or any
 *   character with a voice), or go silent with `#voice none`.
 * - Anyone without a voice uses DEFAULT_VOICE.
 */
export const DEFAULT_VOICE: Voice = { wave: 'square', freq: 220, duty: 0.25 };

/** The player's own voice, for their lines and narration. */
export const PLAYER_VOICE: Voice = { wave: 'triangle', freq: 330 };

/**
 * Everyone who can appear on stage or speak a line, by the key stories use
 * (`#enter thief`, `thief: You're late.`) and their art uses
 * (`images/characters/thief.png`).
 *
 * - `name` shows on name plates and everywhere the school mentions them.
 * - `voice` is how their lines sound as they type out (see above);
 *   without one they get `DEFAULT_VOICE`.
 *
 * School students are characters too: `data/school/students.ts` holds only
 * their schedules and gifts.
 */
export type CharacterDef = { name: string; voice?: Voice };

export const CHARACTERS: Record<string, CharacterDef> = {
  rena: { name: 'Rena', voice: { wave: 'square', freq: 520, duty: 0.5 } },
  witch: { name: 'The Witch', voice: { wave: 'saw', freq: 190, slide: -200 } },
  thief: { name: 'The Thief', voice: { wave: 'square', freq: 440, duty: 0.125, length: 35 } },
  knight: { name: 'The Knight', voice: { wave: 'square', freq: 140, duty: 0.5, length: 60 } },
  mage: { name: 'The Mage', voice: { wave: 'sine', freq: 660, slide: 150 } },
  // royale fauna: placeholder art
  beast: { name: 'Beast', voice: { wave: 'saw', freq: 90, length: 70 } },
};

/** A character's name; a key nobody has defined yet shows capitalized (`shopkeeper` is "Shopkeeper"). */
export const characterName = (key: string): string =>
  CHARACTERS[key]?.name ?? key.charAt(0).toUpperCase() + key.slice(1);

/** Every voice by key, as `#voice` takes it: `default`, `player`, and each character that has one. */
export const VOICES: Record<string, Voice> = {
  default: DEFAULT_VOICE,
  player: PLAYER_VOICE,
  ...Object.fromEntries(
    Object.entries(CHARACTERS).flatMap(([key, character]) => (character.voice ? [[key, character.voice]] : [])),
  ),
};
