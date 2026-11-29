import type { Voice } from './voices';

/** Voice files the placeholder voices share, told apart by pitch. */
const FEMALE = ['female_standard_1', 'female_standard_2', 'female_standard_3', 'female_standard_4'];

/**
 * Everyone who can appear on stage or speak a line, by the key stories use
 * (`#enter thief`, `thief: You're late.`) and their art uses
 * (`images/characters/thief.png`).
 *
 * - `name` shows on name plates and everywhere the school mentions them.
 * - `voice` is how their lines sound as they type out (`data/voices.ts`);
 *   without one they get `DEFAULT_VOICE`.
 *
 * School students are characters too: `data/school/students.ts` holds only
 * their schedules and gifts.
 */
export type CharacterDef = { name: string; voice?: Voice };

export const CHARACTERS: Record<string, CharacterDef> = {
  rena: { name: 'Rena' },
  witch: { name: 'The Witch', voice: { sounds: FEMALE, pitch: -300 } },
  thief: { name: 'The Thief', voice: { sounds: FEMALE, pitch: 100 } },
  knight: { name: 'The Knight', voice: { sounds: FEMALE, pitch: -150 } },
  mage: { name: 'The Mage', voice: { sounds: FEMALE, pitch: 250 } },
};

/** A character's name; a key nobody has defined yet shows capitalized (`shopkeeper` is "Shopkeeper"). */
export const characterName = (key: string): string =>
  CHARACTERS[key]?.name ?? key.charAt(0).toUpperCase() + key.slice(1);
