import { describe, expect, it } from 'vitest';
import { IMAGES, INK_STORIES, MUSIC } from '../../src/assets/manifest';
import { ENEMIES } from '../../src/data/enemies';
import { CUTSCENES, RENA_FIGHT } from '../../src/data/cutscenes';
import { OPENING } from '../../src/data/battleLook';

describe.each(Object.entries(CUTSCENES))('cutscene "%s"', (_, { song, leadMs, dropMs, story, background }) => {
  it('has its song, story and background', () => {
    expect(MUSIC).toHaveProperty([song]);
    expect(INK_STORIES).toHaveProperty([story]);
    expect(IMAGES).toHaveProperty([`backgrounds/${background}`]);
  });

  it('has its times in order, over before the opening lights the stage', () => {
    const times = [...INK_STORIES[story].matchAll(/^\s*#at (-?[\d.]+)/gm)].map((match) => Number(match[1]) * 1000);
    expect(times.length).toBeGreaterThan(0);
    expect(times[0]).toBeGreaterThanOrEqual(-(leadMs ?? 0));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[times.length - 1]).toBeLessThanOrEqual(dropMs - OPENING.times.fight + OPENING.times.technique);
  });

  it('has a knot for the talk between HP bars, and each ending', () => {
    for (const knot of ['round_2', 'round_3', 'won', 'lost', 'fled']) expect(INK_STORIES[story]).toContain(`=== ${knot} ===`);
  });
});

it("the main menu's Rena is a fight and a scene that are there", () => {
  expect(ENEMIES).toHaveProperty([RENA_FIGHT.enemy]);
  expect(CUTSCENES).toHaveProperty([RENA_FIGHT.cutscene]);
});
