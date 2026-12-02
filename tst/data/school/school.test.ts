import { describe, expect, it } from 'vitest';
import { SCHOOL } from '../../../src/data/school';
import { IMAGES, INK_STORIES, STORY_KEYS } from '../../../src/assets/manifest';
import { HANGOUTS } from '../../../src/data/school/hangouts';
import { checkSchoolData } from '../../../src/model/schoolValidate';
import { STARS } from '../../../src/data/school/stars';
import { STUDENTS } from '../../../src/data/school/students';

/** The real school data passes the same check Boot runs. */
describe('school data', () => {
  it('has no problems', () => {
    expect(checkSchoolData(SCHOOL, STORY_KEYS, Object.keys(IMAGES))).toEqual([]);
  });

  it('gives bond in every hangout story, with add_bond for its own student', () => {
    for (const hangout of Object.values(HANGOUTS)) {
      expect(INK_STORIES[hangout.scene], hangout.scene).toContain(`add_bond("${hangout.student}"`);
    }
  });

  it('gives every student some stars', () => {
    for (const id of Object.keys(STUDENTS)) {
      expect(Object.values(STARS).filter((star) => star.student === id).length).toBeGreaterThan(0);
    }
  });
});
