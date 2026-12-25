import { describe, expect, it, vi } from 'vitest';
import { IMAGES } from '../../../src/assets/manifest';
import { characterArt, missingParts, RIGS } from '../../../src/data/rigs';

const exists = (key: string) => key in IMAGES;

describe('RIGS', () => {
  it.each(Object.entries(RIGS))('%s has every picture, and a still one to fall back on', (name, def) => {
    expect(missingParts(name, def, exists)).toEqual([]);
    expect(exists(`characters/${name}`)).toBe(true);
  });
});

describe('characterArt', () => {
  it('uses a rig wherever its character is', () => {
    expect(characterArt('rena', exists)).toEqual({ texture: 'rigs/rena/base', framing: RIGS.rena.framing, rig: RIGS.rena });
  });

  it('uses the still picture for everyone else, and for emotions', () => {
    expect(characterArt('knight', exists)).toEqual({ texture: 'characters/knight', framing: undefined });
    expect(characterArt('rena-angry', exists).texture).toBe('characters/rena-angry');
  });

  it('gives a rig its hair', () => {
    expect(characterArt('thief', exists).hair).toMatchObject({ key: 'rigs/thief/hair', front: RIGS.thief.hair!.front });
  });

  it('uses a draft only when asked for', () => {
    RIGS.rena.draft = true;
    expect(characterArt('rena', exists).texture).toBe('characters/rena');
    expect(characterArt('rena', exists, { drafts: true }).texture).toBe('rigs/rena/base');
    delete RIGS.rena.draft;
  });

  it('needs a face for a blow that landed only from rigs that have one', () => {
    const without = (key: string) => exists(key) && !key.endsWith('-landed');
    expect(missingParts('thief', RIGS.thief, without)).toEqual(['rigs/thief/face-landed', 'rigs/thief/glow-landed']);
    expect(missingParts('rena', RIGS.rena, without)).toEqual([]);
  });

  it('falls back to the still picture when a part is missing, and says which', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(characterArt('rena', (key) => exists(key) && key !== 'rigs/rena/mouth-open')).toEqual({ texture: 'characters/rena', framing: undefined });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('rigs/rena/mouth-open'));
    warn.mockRestore();
  });
});
