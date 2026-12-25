import { FRAMING, type Framing } from '../framing';
import type { HairLayers } from '../../fx/types';
import { RENA_RIG } from './rena';
import { THIEF_RIG } from './thief';
import { baseKey, GLOW_COVERS, glowKey, hairKey, hairLayers, hasFrame, partKey, RIG_FRAMES, RIG_PARTS, SHAPED_PARTS, type RigDef } from './types';

export * from './types';

/**
 * Characters whose art moves, by key (`rena`): one file here and one folder of
 * art each (`images/rigs/<name>/`). A rig is used wherever the character is, in
 * place of their still picture in `images/characters/`.
 */
export const RIGS: Record<string, RigDef> = {
  rena: RENA_RIG,
  thief: THIEF_RIG,
};

/** The images a rig needs that aren't there. */
export const missingParts = (name: string, def: RigDef, exists: (key: string) => boolean): string[] =>
  [baseKey(name), `${baseKey(name)}_n`]
    .concat(RIG_PARTS.filter((part) => def[part])
      .flatMap((part) => RIG_FRAMES[part].filter((frame) => hasFrame(def, frame)).flatMap((frame) => {
        const key = partKey(name, part, frame);
        return SHAPED_PARTS.includes(part) ? [key, `${key}_n`] : [key];
      })))
    .concat(def.glow ? [glowKey(name), ...GLOW_COVERS.filter((cover) => hasFrame(def, cover)).map((cover) => glowKey(name, cover))] : [])
    .concat(def.hair ? ['', '_n', '-sway'].map((suffix) => hairKey(name) + suffix) : [])
    .filter((key) => !exists(key));

/** How a character is drawn: the image, where the face is on it (close-ups), the hair drawn with it, and the parts that move, if any. */
export type CharacterArt = { texture: string; framing?: Framing; hair?: HairLayers; rig?: RigDef };

/**
 * The art for a character (`rena`), or one of their emotions (`thief-angry`):
 * their rig if they have one, else the still picture. A rig with images missing
 * isn't used, and says so; one that's a draft is only used if asked for.
 */
export function characterArt(art: string, exists: (key: string) => boolean, { drafts = false } = {}): CharacterArt {
  const rig = Object.hasOwn(RIGS, art) ? RIGS[art] : undefined;
  if (rig && (drafts || !rig.draft)) {
    const missing = missingParts(art, rig, exists);
    if (missing.length === 0) return { texture: baseKey(art), framing: rig.framing, rig, ...(rig.hair && { hair: hairLayers(art, rig.hair) }) };
    console.warn(`[rigs] ${art} can't move: no ${missing.join(', ')} in src/assets/images`);
  }
  return { texture: `characters/${art}`, framing: FRAMING[art] };
}
