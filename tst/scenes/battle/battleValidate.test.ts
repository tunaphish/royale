import { describe, expect, it } from 'vitest';
import { IMAGES, MUSIC, SFX } from '../../../src/assets/manifest';
import { FX } from '../../../src/data/fx';
import { BATTLE_CONTENT, checkBattleData, type BattleAssets, type BattleContent } from '../../../src/scenes/battle/battleValidate';

const ASSETS: BattleAssets = {
  fx: Object.keys(FX),
  sounds: Object.keys(SFX),
  music: Object.keys(MUSIC),
  images: Object.keys(IMAGES),
};

/** The real battle data, with one change. */
const changed = (change: (content: BattleContent) => void): BattleContent => {
  const content = structuredClone(BATTLE_CONTENT);
  change(content);
  return content;
};

const problemsWith = (change: (content: BattleContent) => void): string[] => checkBattleData(changed(change), ASSETS);

describe('checkBattleData', () => {
  it('passes the real battle data, as Boot checks it', () => {
    expect(checkBattleData(BATTLE_CONTENT, ASSETS)).toEqual([]);
  });

  it('catches a missing FX', () => {
    expect(problemsWith((c) => (c.juice['STRIKE_JUICE.crit'].fx = 'nope'))).toEqual([
      'STRIKE_JUICE.crit.fx: no FX "nope" in data/fx.ts',
    ]);
  });

  it('catches missing sounds, music and art', () => {
    const problems = problemsWith((c) => {
      c.sounds.MISS_SOUND = 'nope';
      c.enemies.thief.music = 'nope';
      c.enemies.thief.character = 'nope';
      c.enemies.thief.background = 'nope';
    });
    expect(problems).toHaveLength(4);
    expect(problems[0]).toContain('MISS_SOUND');
  });

  it('catches a crit zone wider than its zone', () => {
    expect(problemsWith((c) => (c.zones[0].critWidth = c.zones[0].width + 1))).toEqual([
      expect.stringContaining('critWidth'),
    ]);
  });

  it('catches zones that overlap, across 0°', () => {
    const problems = problemsWith((c) => {
      c.zones = [
        { name: 'a', angle: 355, width: 20, critWidth: 4 },
        { name: 'b', angle: 8, width: 10, critWidth: 4 },
      ];
    });
    expect(problems).toEqual(['ZONES "a": overlaps "b"']);
  });

  it('catches an action that costs more than the gauge holds', () => {
    expect(problemsWith((c) => (c.atb.bars = 1))).toEqual(['ACTIONS.parry.cost: 2 is more than ATB.bars, so it always ends in debt']);
  });

  it('catches a backwards range and a round of no actions', () => {
    const problems = problemsWith((c) => {
      c.enemies.thief.rounds.restMs = [7000, 5000];
      c.enemies.thief.rounds.actions = [0, 2];
    });
    expect(problems).toHaveLength(2);
  });

  it('catches an attack with no hits', () => {
    expect(problemsWith((c) => (c.enemies.thief.attacks[0].hits = []))).toEqual([
      expect.stringContaining('needs at least one hit'),
    ]);
  });
});
