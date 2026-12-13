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

/** One of the thief's techniques, by name. */
const byName = (c: BattleContent, name: string) => c.enemies.thief.techniques.find((t) => t.name === name)!;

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

  it('catches a shatter quicker than a tap', () => {
    expect(problemsWith((c) => (c.player.shatter.holdMs = 100))).toEqual([
      expect.stringContaining('PLAYER.shatter.holdMs: must be longer than holdMs'),
    ]);
  });

  it('catches two techniques on one limb, for the player and the enemy', () => {
    const problems = problemsWith((c) => {
      c.techniques[1].limb = c.techniques[0].limb;
      byName(c, 'Crescent Cleave').limb = 'left-arm';
    });
    expect(problems).toEqual([
      'TECHNIQUES "Shield".limb: "right-arm" already has a technique; one per quadrant',
      'ENEMIES.thief technique "Crescent Cleave".limb: "left-arm" already has a technique; one per limb',
    ]);
  });

  it('checks stored techniques too, and catches one that is also equipped', () => {
    const problems = problemsWith((c) => {
      c.stored[0].cost = -1;
      c.stored.push(c.techniques[0]);
    });
    expect(problems).toEqual([
      expect.stringContaining('STORED_TECHNIQUES "Sunder".cost'),
      'STORED_TECHNIQUES "Charge": is in TECHNIQUES too',
    ]);
  });

  it('catches an action that does nothing, and uses that need a tap it lacks', () => {
    const problems = problemsWith((c) => {
      c.techniques[0] = { name: 'Nothing', limb: 'right-arm', cost: 1, uses: { kind: 'taps', count: 2 } };
    });
    expect(problems).toEqual([
      'TECHNIQUES "Nothing": does nothing: it needs a tap, a hold, or both',
      'TECHNIQUES "Nothing".uses: "taps" counts taps, but it has no tap',
    ]);
  });

  it('catches a base action without both a tap and a hold', () => {
    expect(problemsWith((c) => delete c.player.action.hold)).toEqual(['PLAYER.action: the base action needs both a tap and a hold']);
  });

  it('catches a negative hit-stop', () => {
    expect(problemsWith((c) => (c.hitStop.crit = -1))).toEqual(['HIT_STOP_MS.crit: can\'t be negative (is -1)']);
  });

  it('catches a pose with no still', () => {
    expect(problemsWith((c) => (byName(c, 'Iron Ward').pose = 'nope'))).toEqual([
      'ENEMIES.thief technique "Iron Ward".pose: no still "stills/nope" in src/assets/images',
    ]);
  });

  it('catches a ward on its own limb, or on no limb', () => {
    const problems = problemsWith((c) => {
      byName(c, 'Iron Ward').effect = { kind: 'ward', limbs: ['left-arm', 'nope' as never] };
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
  it("catches the knight's techniques out of range, and stages on only some techniques", () => {
    const knight = (c: BattleContent, name: string) => c.enemies.knight.techniques.find((t) => t.name === name)!;
    const problems = problemsWith((c) => {
      knight(c, 'Plate Armor').effect = { kind: 'armor', reduction: 3, limbs: 5 };
      const vigil = knight(c, 'Vigil').effect;
      if (vigil.kind === 'stance') vigil.breakCharge = 2;
      knight(c, 'Momentum').effect = { kind: 'momentum', perStack: 0.4, maxStacks: 3 };
      const oath = knight(c, 'Oathblade').effect;
      if (oath.kind === 'attack') oath.attack.superArmor = 1.5;
      delete knight(c, 'Plate Armor').stage;
    });
    expect(problems).toEqual(expect.arrayContaining([
      'ENEMIES.knight.techniques: give every technique a stage, or none',
      'ENEMIES.knight technique "Plate Armor".limbs: must be a whole number, 1 to 4 (is 5)',
      'ENEMIES.knight technique "Vigil".breakCharge: must be 0 to 1 (is 2)',
      'ENEMIES.knight technique "Momentum".perStack: must be over 0, and perStack × maxStacks under 1 (is 0.4 × 3)',
      'ENEMIES.knight technique "Oathblade" "Oathblade".superArmor: must be 0 to 1 (is 1.5)',
    ]));
  });
});
