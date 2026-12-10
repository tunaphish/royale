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
      c.sounds['SOUNDS.miss'] = 'nope';
      c.enemies.thief.music = 'nope';
      c.enemies.thief.character = 'nope';
      c.enemies.thief.background = 'nope';
    });
    expect(problems).toHaveLength(4);
    expect(problems[0]).toContain('SOUNDS.miss');
  });

  it('catches a crit band wider than its limb', () => {
    expect(problemsWith((c) => (c.limbs['left-arm'].critWidth = c.limbs['left-arm'].width + 1))).toEqual([
      expect.stringContaining('critWidth'),
    ]);
  });

  it('catches limbs that overlap, across 0°', () => {
    const problems = problemsWith((c) => {
      c.limbs['left-arm'] = { name: 'left arm', angle: 355, width: 20, critWidth: 4 };
      c.limbs['right-arm'] = { name: 'right arm', angle: 8, width: 10, critWidth: 4 };
    });
    expect(problems).toEqual(['LIMBS.right-arm: overlaps "left-arm"']);
  });

  it('catches a slot that costs more than the pool holds', () => {
    expect(problemsWith((c) => (c.player.mana.max = 4))).toEqual(['PLAYER.mana.slotCost: 6 is more than the pool\'s max 4']);
  });

  it('catches two techniques on one limb, for the player and the enemy', () => {
    const problems = problemsWith((c) => {
      c.techniques[1].limb = c.techniques[0].limb;
      c.enemies.thief.techniques[1].limb = 'left-arm';
    });
    expect(problems).toEqual([
      'TECHNIQUES "Parry".limb: "right-arm" already has a technique; one per quadrant',
      'ENEMIES.thief technique "Crescent Cleave".limb: "left-arm" already has a technique; one per limb',
    ]);
  });

  it('catches a pose with no still', () => {
    expect(problemsWith((c) => (c.enemies.thief.techniques[0].pose = 'nope'))).toEqual([
      'ENEMIES.thief technique "Iron Ward".pose: no still "stills/nope" in src/assets/images',
    ]);
  });

  it('catches a ward on its own limb, or on no limb', () => {
    const problems = problemsWith((c) => {
      c.enemies.thief.techniques[0].effect = { kind: 'ward', limbs: ['left-arm', 'nope' as never] };
    });
    expect(problems).toEqual([
      'ENEMIES.thief technique "Iron Ward".limbs: wards its own limb, so it could never be broken',
      expect.stringContaining('no limb "nope"'),
    ]);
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
