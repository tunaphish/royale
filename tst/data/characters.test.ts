import { describe, expect, it } from 'vitest';
import { CHARACTERS, characterName } from '../../src/data/characters';
import { SCHOOL } from '../../src/data/school';
import { IMAGES } from '../../src/assets/manifest';

describe('CHARACTERS', () => {
  it('has every school student, so they have a name and voice', () => {
    expect(Object.keys(SCHOOL.students).filter((student) => !(student in CHARACTERS))).toEqual([]);
  });

  it('has art for every character', () => {
    expect(Object.keys(CHARACTERS).filter((key) => !(`characters/${key}` in IMAGES))).toEqual([]);
  });

  it('names characters nobody has defined from their key', () => {
    expect(characterName('thief')).toBe('The Thief');
    expect(characterName('shopkeeper')).toBe('Shopkeeper');
  });
});
