import { CHARACTERS } from './characters';

/**
 * Blip voices: the sound played as a line types out.
 *
 * - A character's lines (`thief: ...`) use their voice, set with the rest of
 *   them in `data/characters.ts`.
 * - The player's lines (`you: ...`) and narration use `player`, below.
 * - A line can pick a voice with `#voice <key>` (`player` or any character
 *   with a voice), or go silent with `#voice none`.
 * - Anyone without a voice uses DEFAULT_VOICE.
 *
 * `sounds` are keys in src/assets/audio/sfx; one is picked at random per blip,
 * never the same one twice in a row. `pitch` shifts them in cents (100 = one
 * semitone), so characters can share files and still sound different.
 */
export type Voice = {
  sounds: string[];
  pitch?: number;
  volume?: number;
};

export const DEFAULT_VOICE: Voice = {
  sounds: ['male_standard_1', 'male_standard_2', 'male_standard_3', 'male_standard_4'],
};

/** The player's own voice, for their lines and narration. */
export const PLAYER_VOICE: Voice = {
  sounds: ['female_standard_1', 'female_standard_2', 'female_standard_3', 'female_standard_4'],
};

/** Every voice by key: `player`, and each character that has one. */
export const VOICES: Record<string, Voice> = {
  player: PLAYER_VOICE,
  ...Object.fromEntries(
    Object.entries(CHARACTERS).flatMap(([key, character]) => (character.voice ? [[key, character.voice]] : [])),
  ),
};
