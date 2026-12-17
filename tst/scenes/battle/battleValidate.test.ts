import { describe, expect, it } from 'vitest';
import { IMAGES, INK_STORIES, MUSIC, SFX } from '../../../src/assets/manifest';
import { FX } from '../../../src/data/fx';
import { BATTLE_CONTENT, checkBattleData, type BattleAssets, type BattleContent } from '../../../src/scenes/battle/battleValidate';

const ASSETS: BattleAssets = {
  fx: Object.keys(FX),
  sounds: Object.keys(SFX),
  music: Object.keys(MUSIC),
  images: Object.keys(IMAGES),
  stories: INK_STORIES,
};

/** The real battle data, with one change. */
const changed = (change: (content: BattleContent) => void): BattleContent => {
  const content = structuredClone(BATTLE_CONTENT);
  change(content);
  return content;
};

/** An enemy technique, by ID. */
const byId = (c: BattleContent, id: string) => c.enemyTechniques[id];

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

  it("catches an opening with an active twice, or one that isn't there, and an enemy's two actives on one limb", () => {
    const problems = problemsWith((c) => {
      c.opening.actives = { 'left-arm': 'evade', 'right-arm': 'evade', 'left-leg': 'nope' };
      c.enemies.thief.techniques = ['crescent-cleave', 'oathblade', 'iron-ward', 'bramble-skin'];
    });
    expect(problems).toEqual([
      'OPENING_LOADOUT.actives.right-arm: "evade" is on two quadrants',
      'OPENING_LOADOUT.actives.left-leg: no active "nope" in TECHNIQUES',
      'ENEMIES.thief.techniques: two actives on "right-arm"; one per limb',
    ]);
  });

  it('catches costs a gauge could never pay, a hold with no cost a second, and costs for what it lacks', () => {
    const problems = problemsWith((c) => {
      c.basics['left-leg'].costs = { press: 0 };
      c.basics['right-leg'].costs = { press: 120, hold: 10, release: 5 };
      c.basics['right-arm'].refillMs = 0;
    });
    expect(problems).toEqual([
      'BASICS.right-arm.refillMs: must be > 0 (is 0)',
      'BASICS.left-leg.costs.hold: a hold needs a cost a second, or it lasts as long as it likes',
      'BASICS.right-leg.costs.press: more than a full gauge (100): it could never be paid (is 120)',
      'BASICS.right-leg.costs.hold: costs a second of holding, but it has no hold',
      'BASICS.right-leg.costs.release: only a charge is let go',
    ]);
  });

  it('catches thorns out of range', () => {
    const problems = problemsWith((c) => {
      c.enemyTechniques['bramble-skin'].effect = { kind: 'thorns', damagePerSecond: 0, limbs: 5, spread: [20, 10] };
    });
    expect(problems).toEqual([
      'ENEMY_TECHNIQUES.bramble-skin.damagePerSecond: must be > 0 (is 0)',
      'ENEMY_TECHNIQUES.bramble-skin.limbs: must be a whole number, 1 to 4 (is 5)',
      expect.stringContaining('ENEMY_TECHNIQUES.bramble-skin.spread'),
    ]);
  });

  it('catches openings that name nothing, and an enemy that opens with nothing', () => {
    const problems = problemsWith((c) => {
      c.opening.passives = ['nope'];
      c.enemies.thief.techniques = [];
    });
    expect(problems).toEqual([
      'OPENING_LOADOUT.passives: no passive "nope" in PASSIVES',
      'ENEMIES.thief.techniques: needs at least one technique',
    ]);
  });

  it("catches the player's costs and income out of range", () => {
    const problems = problemsWith((c) => {
      c.techniques.charge.cost = -1;
      c.basics['right-arm'].cost = 1;
      c.passives.focus.cost = 1.5;
      c.player.income = [];
    });
    expect(problems).toEqual([
      "PLAYER.income: needs at least one round's income",
      'BASICS.right-arm.cost: basics are free (is 1)',
      'TECHNIQUES.charge.cost: must be a whole number, at least 0 (is -1)',
      'PASSIVES.focus.cost: must be a whole number, at least 0 (is 1.5)',
    ]);
  });

  it('checks stored enemy techniques too, and catches one that is also in ENEMY_TECHNIQUES', () => {
    const problems = problemsWith((c) => {
      c.storedEnemyTechniques.maul = { ...c.enemyTechniques.maul };
      c.storedEnemyTechniques.frenzy.description = '';
    });
    expect(problems).toEqual([
      'STORED_ENEMY_TECHNIQUES.maul: is in ENEMY_TECHNIQUES too',
      `STORED_ENEMY_TECHNIQUES.frenzy.description: needs a description: the enemy's tab shows it`,
    ]);
  });

  it('catches a narrowing out of range', () => {
    expect(problemsWith((c) => (byId(c, 'razor-edge').effect = { kind: 'narrow', multiplier: 1.5 }))).toEqual(['ENEMY_TECHNIQUES.razor-edge.multiplier: must be over 0, at most 1 (is 1.5)']);
  });

  it('checks stored techniques too, and catches one that is also in TECHNIQUES', () => {
    const problems = problemsWith((c) => {
      c.stored.sunder = { ...c.techniques.sunder, refillMs: -1 };
      c.stored.charge = c.techniques.charge;
      delete c.techniques.sunder;
    });
    expect(problems).toEqual([
      expect.stringContaining('STORED_TECHNIQUES.sunder.refillMs'),
      'STORED_TECHNIQUES.charge: is in TECHNIQUES too',
    ]);
  });

  it('catches an enemy technique with no description', () => {
    expect(problemsWith((c) => (c.enemyTechniques.maul.description = ''))).toEqual([`ENEMY_TECHNIQUES.maul.description: needs a description: the enemy's tab shows it`]);
  });

  it('catches an active with no description', () => {
    expect(problemsWith((c) => (c.techniques.sweep.description = ' '))).toEqual(['TECHNIQUES.sweep.description: needs a description: the pick shows it']);
  });

  it('catches an action that does nothing, and a guard out of range', () => {
    const problems = problemsWith((c) => {
      c.techniques.charge = { name: 'Nothing', description: 'Nothing.', cost: 2, refillMs: 1000, costs: { press: 10 } };
      c.techniques.shield.hold = { kind: 'guard', takes: 2, maxMs: 0, counter: false };
    });
    expect(problems).toEqual([
      'TECHNIQUES.charge: does nothing: it needs a tap, a hold, or both',
      'TECHNIQUES.shield.hold.takes: must be 0 to 1 (is 2)',
      'TECHNIQUES.shield.hold.maxMs: must be > 0 (is 0)',
    ]);
  });

  it('catches passives out of range', () => {
    const problems = problemsWith((c) => {
      c.passives['quick-hands'].effect = { kind: 'cooldown', multiplier: 0 };
      c.passives['iron-skin'].icon = '';
    });
    expect(problems).toEqual(['PASSIVES.iron-skin.icon: needs an icon', 'PASSIVES.quick-hands.multiplier: must be > 0 (is 0)']);
  });

  it('catches a negative hit-stop', () => {
    expect(problemsWith((c) => (c.hitStop.crit = -1))).toEqual(['HIT_STOP_MS.crit: can\'t be negative (is -1)']);
  });

  it('catches a missing story between rounds, or a round it has no knot for', () => {
    expect(problemsWith((c) => (c.enemies.thief.story = 'nope'))).toEqual(['ENEMIES.thief.story: no story "nope" in src/assets/scripts/stories']);
    expect(problemsWith((c) => (c.enemies.thief.rounds = 4))).toEqual([
      'DRESSED_ROUND_STORY: "battle-rounds" has no knot round_4',
      'ENEMIES.thief.story: "battle-thief" has no knot round_4',
    ]);
  });

  it('catches a pose with no still', () => {
    expect(problemsWith((c) => (c.enemies.thief.pose = 'nope'))).toEqual([
      'ENEMIES.thief.pose: no still "stills/nope" in src/assets/images',
    ]);
  });

  it('catches a ward on no limb, or on every limb (its own included)', () => {
    expect(problemsWith((c) => (byId(c, 'iron-ward').effect = { kind: 'ward', limbs: 0 }))).toEqual(['ENEMY_TECHNIQUES.iron-ward.limbs: must be a whole number, 1 to 3 (is 0)']);
    expect(problemsWith((c) => (byId(c, 'iron-ward').effect = { kind: 'ward', limbs: 4 }))).toEqual(['ENEMY_TECHNIQUES.iron-ward.limbs: must be a whole number, 1 to 3 (is 4)']);
  });

  it('catches moves and picks that name nothing, and numbers out of range', () => {
    const problems = problemsWith((c) => {
      const { behavior } = c.enemies.thief;
      behavior.moves = [{ use: 'nope' }, { use: 'stance', weight: 0, when: { hpBelow: 2 } }];
      behavior.picks = { pool: ['nope'], weights: { quickstep: 0 }, rounds: { 1: 'quickstep', 3: 'nope' } };
      byId(c, 'quickstep').counters = ['nope'];
    });
    expect(problems).toEqual([
      'ENEMIES.thief.behavior.moves[0].use: "nope" is neither a technique in ENEMY_TECHNIQUES nor an active kind (attack, stance, rest, rush)',
      'ENEMIES.thief.behavior.moves[1].weight: must be > 0 (is 0)',
      'ENEMIES.thief.behavior.moves[1].when.hpBelow: must be 0 to 1 (is 2)',
      'ENEMIES.thief.behavior.picks.pool: no technique "nope" in ENEMY_TECHNIQUES',
      'ENEMIES.thief.behavior.picks.weights.quickstep: must be > 0 (is 0)',
      'ENEMIES.thief.behavior.picks.rounds: round 1: picks come before rounds 2 to 3',
      'ENEMIES.thief.behavior.picks.rounds: no technique "nope" in ENEMY_TECHNIQUES',
      `ENEMY_TECHNIQUES.quickstep.counters: no technique or passive "nope" of the player's`,
    ]);
  });

  it('catches a backwards range, a burst of no actions, and no rounds', () => {
    const problems = problemsWith((c) => {
      c.enemies.thief.behavior.pacing.restMs = [7000, 5000];
      c.enemies.thief.behavior.pacing.actions = [0, 2];
      c.enemies.thief.rounds = 0;
      c.enemies.thief.behavior.picks.rounds = {};
    });
    expect(problems).toHaveLength(3);
  });

  it('catches an attack with no hits', () => {
    expect(problemsWith((c) => (c.enemies.thief.behavior.rotation[0].hits = []))).toEqual([
      expect.stringContaining('needs at least one hit'),
    ]);
  });
  it("catches the knight's techniques out of range", () => {
    const problems = problemsWith((c) => {
      byId(c, 'plate-armor').effect = { kind: 'armor', reduction: 3, limbs: 5 };
      const vigil = byId(c, 'vigil').effect;
      if (vigil.kind === 'stance') vigil.breakCharge = 2;
      byId(c, 'momentum').effect = { kind: 'momentum', perStack: 0.4, maxStacks: 3 };
      const oath = byId(c, 'oathblade').effect;
      if (oath.kind === 'attack') oath.attack.superArmor = 1.5;
    });
    expect(problems).toEqual(expect.arrayContaining([
      'ENEMY_TECHNIQUES.plate-armor.limbs: must be a whole number, 1 to 4 (is 5)',
      'ENEMY_TECHNIQUES.vigil.breakCharge: must be 0 to 1 (is 2)',
      'ENEMY_TECHNIQUES.momentum.perStack: must be over 0, and perStack × maxStacks under 1 (is 0.4 × 3)',
      'ENEMY_TECHNIQUES.oathblade "Oathblade".superArmor: must be 0 to 1 (is 1.5)',
    ]));
  });

  it("catches Rena's techniques out of range: a draw hidden its whole wind-up, a crit zone wider than its arc, a turn after it lands, a backwards rest", () => {
    const problems = problemsWith((c) => {
      const draw = byId(c, 'iai').effect;
      if (draw.kind === 'attack') {
        draw.attack.hiddenMs = 3000;
        draw.attack.hits[0].critWidth = 40;
      }
      const swallow = byId(c, 'swallow-return').effect;
      if (swallow.kind === 'attack') swallow.attack.turn = { afterMs: 2600, by: 360 };
      const tea = byId(c, 'tea-time').effect;
      if (tea.kind === 'attack') tea.attack.heal = 0;
      byId(c, 'minds-eye').effect = { kind: 'read', delayMs: -1 };
    });
    expect(problems).toEqual(expect.arrayContaining([
      'ENEMY_TECHNIQUES.iai "Severing Draw".hiddenMs: 3000 hides hit 1 for its whole wind-up (3000); it would land unseen',
      'ENEMY_TECHNIQUES.iai "Severing Draw" hit 1.critWidth: must be 0 to its width 30 (is 40)',
      'ENEMY_TECHNIQUES.swallow-return "Swallow Return".turn.by: must be over 0 and under 360 (is 360)',
      'ENEMY_TECHNIQUES.swallow-return "Swallow Return".turn.afterMs: 2600 turns hit 1 only once it has landed (2600)',
      'ENEMY_TECHNIQUES.tea-time "Tea Time".heal: must be > 0 (is 0)',
      "ENEMY_TECHNIQUES.minds-eye.delayMs: can't be negative (is -1)",
    ]));
  });
});
