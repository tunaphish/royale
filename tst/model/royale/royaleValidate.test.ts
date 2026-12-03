import { describe, expect, it } from 'vitest';
import { ROYALE } from '../../../src/data/royale';
import { ENEMIES } from '../../../src/data/battle';
import { CHARACTERS } from '../../../src/data/characters';
import { INK_STORIES } from '../../../src/assets/manifest';
import { checkRoyaleData } from '../../../src/model/royale/royaleValidate';

describe('checkRoyaleData', () => {
  const refs = { stories: Object.keys(INK_STORIES), enemies: Object.keys(ENEMIES), characters: Object.keys(CHARACTERS) };

  it("finds nothing wrong with the game's data", () => {
    expect(checkRoyaleData(ROYALE, refs)).toEqual([]);
  });

  it('catches missing stories, fights and characters', () => {
    const broken = {
      ...ROYALE,
      fauna: { wolf: { enemy: 'nope', gold: [1, 2] as [number, number], rewardChance: 0 } },
      events: { x: { story: 'missing-story' } },
      encounters: { ghost: { talk: 'missing-talk' } },
    };
    const problems = checkRoyaleData(broken, refs);
    expect(problems.some((p) => p.includes('nope'))).toBe(true);
    expect(problems.some((p) => p.includes('missing-story'))).toBe(true);
    expect(problems.some((p) => p.includes('ghost'))).toBe(true);
    expect(problems.some((p) => p.includes('missing-talk'))).toBe(true);
  });
});
