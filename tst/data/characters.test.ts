import { describe, expect, it } from 'vitest';
import { CHARACTERS, characterName } from '../../src/data/characters';
import { IMAGES } from '../../src/assets/manifest';
import { WEEK_CONTENT } from '../../src/data/week/content';

describe('CHARACTERS', () => {
  it("has the duel week's cast, so they have a name and voice", () => {
    expect(WEEK_CONTENT.students.filter((student) => !(student in CHARACTERS))).toEqual([]);
  });

  it('has art for every character', () => {
    expect(Object.keys(CHARACTERS).filter((key) => !(`characters/${key}` in IMAGES))).toEqual([]);
  });

  it('names characters nobody has defined from their key', () => {
    expect(characterName('thief')).toBe('The Thief');
    expect(characterName('shopkeeper')).toBe('Shopkeeper');
  });
});
