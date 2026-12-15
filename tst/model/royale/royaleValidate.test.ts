import { describe, expect, it } from 'vitest';
import { ROYALE } from '../../../src/data/royale';
import { ENEMIES } from '../../../src/data/enemies';
import { CHARACTERS } from '../../../src/data/characters';
import { FX } from '../../../src/data/fx';
import { LIGHTING } from '../../../src/data/lighting';
import { IMAGES, INK_STORIES } from '../../../src/assets/manifest';
import { checkRoyaleData } from '../../../src/model/royale/royaleValidate';

describe('checkRoyaleData', () => {
  const refs = {
    stories: INK_STORIES,
    enemies: Object.keys(ENEMIES),
    characters: Object.keys(CHARACTERS),
    images: Object.keys(IMAGES),
    moods: Object.keys(LIGHTING),
    fx: Object.keys(FX),
  };

  it("finds nothing wrong with the game's data", () => {
    expect(checkRoyaleData(ROYALE, refs)).toEqual([]);
  });

  it('catches missing stories and fights, unlearnable secrets, and places with too few exits', () => {
    const broken = structuredClone(ROYALE);
    broken.fauna.wolf = { enemy: 'nope', gold: [1, 2], rewardChance: 0 };
    broken.storylets.ghost = { kind: 'pool', story: 'missing-story' };
    broken.arena.passages.push({ id: 'vent', between: ['chapel', 'greenhouse'], secret: 'vent' });
    broken.arena.passages = broken.arena.passages.filter((p) => p.id !== 'library-chapel');
    const problems = checkRoyaleData(broken, refs);
    expect(problems.some((p) => p.includes('nope'))).toBe(true);
    expect(problems.some((p) => p.includes('missing-story'))).toBe(true);
    expect(problems.some((p) => p.includes('no story learns "vent"'))).toBe(true);
    expect(problems.some((p) => p.includes('arena "chapel": has 1 exits'))).toBe(true);
  });

  it('catches a payoff whose thread no story opens', () => {
    const broken = structuredClone(ROYALE);
    broken.storylets.reunion = { kind: 'payoff', story: 'royale-steps-in', thread: 'ally' };
    const stories = { ...INK_STORIES, 'royale-camp': '', 'royale-arrival': '' };
    expect(checkRoyaleData(broken, { ...refs, stories })).toContain('storylet "reunion": no story opens a "ally" thread');
  });
});
