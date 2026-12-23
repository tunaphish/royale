import { describe, expect, it } from 'vitest';
import { IMAGES } from '../../src/assets/manifest';
import { missingParts, RIGS } from '../../src/data/rigs';

const exists = (key: string) => key in IMAGES;

describe('RIGS', () => {
  it.each(Object.entries(RIGS))('%s has its picture and every frame', (art, def) => {
    expect(exists(`characters/${art}`)).toBe(true);
    expect(missingParts(art, def, exists)).toEqual([]);
  });
});
