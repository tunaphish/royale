import { describe, expect, it } from 'vitest';
import { SCHOOL } from '../../../src/data/school';
import { IMAGES, INK_STORIES, MUSIC, SFX } from '../../../src/assets/manifest';
import { checkSchoolData } from '../../../src/model/schoolValidate';
import { STARS } from '../../../src/data/school/stars';
import { STUDENTS } from '../../../src/data/school/students';

/** The real school data passes the same check Boot runs. */
describe('school data', () => {
  it('has no problems', () => {
    expect(checkSchoolData(SCHOOL, INK_STORIES, Object.keys(IMAGES), Object.keys(MUSIC), Object.keys(SFX))).toEqual([]);
  });


  it('gives every student some stars', () => {
    for (const id of Object.keys(STUDENTS)) {
      expect(Object.values(STARS).filter((star) => star.student === id).length).toBeGreaterThan(0);
    }
  });
});
