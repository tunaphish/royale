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

  it('catches zones out of range: a crit band wider than its zone, a zone too wide, or none at all', () => {
    expect(problemsWith((c) => {
      c.zones[0].critWidth = 40;
      c.zones[1].width = 360;
    })).toEqual([
      'ZONES[0].critWidth: must be 0 to its width 22 (is 40)',
      'ZONES[1].width: must be over 0 and under 360 (is 360)',
    ]);
    expect(problemsWith((c) => (c.zones = []))).toEqual(['ZONES: needs at least one: there would be nothing to hit']);
  });

  it("catches an opening with an active twice, one that isn't there, and the wrong number of slots", () => {
    expect(problemsWith((c) => (c.opening.actives = ['attack', 'attack', 'nope', null]))).toEqual([
      'OPENING_LOADOUT.actives[1]: "attack" is in two slots',
      'OPENING_LOADOUT.actives[2]: no active "nope" in TECHNIQUES or BASICS',
    ]);
    expect(problemsWith((c) => (c.opening.actives = ['attack']))).toEqual(['OPENING_LOADOUT.actives: needs 4 slots, null for an empty one (has 1)']);
  });

  it('catches a sprint with no drain, a drain with no hold, and costs past the whole bar', () => {
    const problems = problemsWith((c) => {
      delete c.techniques.sprint.atbPerSecond;
      c.basics.attack.atbPerSecond = 1;
      c.techniques.deathblow.atb = 4;
      c.player.atb.refillMs = 0;
    });
    expect(problems).toEqual([
      'PLAYER.atb.refillMs: must be > 0 (is 0)',
      'BASICS.attack.atbPerSecond: drains while held, but it has no hold',
      'TECHNIQUES.deathblow.atb: 4 is more than the whole bar (3)',
      'TECHNIQUES.sprint.atbPerSecond: a sprint needs a drain, or it runs forever',
    ]);
  });

  it('catches thorns out of range', () => {
    const problems = problemsWith((c) => {
      c.enemyTechniques['bramble-skin'].effect = { kind: 'thorns', damagePerSecond: 0, bands: 7, width: [20, 10] };
    });
    expect(problems).toEqual([
      'ENEMY_TECHNIQUES.bramble-skin.damagePerSecond: must be > 0 (is 0)',
      'ENEMY_TECHNIQUES.bramble-skin.bands: must be a whole number, 1 to 6 (is 7)',
      expect.stringContaining('ENEMY_TECHNIQUES.bramble-skin.width'),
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
      c.techniques.deathblow.cost = -1;
      c.basics.attack.cost = 1;
      c.player.evade.atb = -1;
      c.passives.focus.cost = 1.5;
      c.player.income = [];
    });
    expect(problems).toEqual([
      "PLAYER.income: needs at least one round's income",
      "PLAYER.evade.atb: can't be negative (is -1)",
      'BASICS.attack.cost: basics are free (is 1)',
      'TECHNIQUES.deathblow.cost: must be a whole number, at least 0 (is -1)',
      'PASSIVES.focus.cost: must be a whole number, at least 0 (is 1.5)',
    ]);
  });

  it('catches a narrowing out of range', () => {
    expect(problemsWith((c) => (byId(c, 'razor-edge').effect = { kind: 'narrow', multiplier: 1.5 }))).toEqual(['ENEMY_TECHNIQUES.razor-edge.multiplier: must be over 0, at most 1 (is 1.5)']);
  });

  it('catches an enemy technique with no description', () => {
    expect(problemsWith((c) => (c.enemyTechniques.maul.description = ''))).toEqual([`ENEMY_TECHNIQUES.maul.description: needs a description: the enemy's list shows it`]);
  });

  it('catches an active with no description', () => {
    expect(problemsWith((c) => (c.techniques.deathblow.description = ' '))).toEqual(['TECHNIQUES.deathblow.description: needs a description: the pick shows it']);
  });

  it('catches an action that does nothing, uses that need a tap it lacks, and a guard out of range', () => {
    const problems = problemsWith((c) => {
      c.techniques.flurry = { name: 'Nothing', description: 'Nothing.', cost: 2, atb: 1, uses: { kind: 'taps', count: 2 } };
      c.techniques.charge.hold = { kind: 'guard', takes: 2, maxMs: 0, counter: true };
    });
    expect(problems).toEqual([
      'TECHNIQUES.flurry: does nothing: it needs a tap, a hold, or both',
      'TECHNIQUES.flurry.uses: "taps" counts taps, but it has no tap',
      'TECHNIQUES.charge.hold.takes: must be 0 to 1 (is 2)',
      'TECHNIQUES.charge.hold.maxMs: must be > 0 (is 0)',
    ]);
  });

  it('catches passives out of range', () => {
    const problems = problemsWith((c) => {
      c.passives['quick-hands'].effect = { kind: 'refill', multiplier: 0 };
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

  it('catches rotations and picks that name nothing, and numbers out of range', () => {
    const problems = problemsWith((c) => {
      const { behavior } = c.enemies.thief;
      behavior.rotation.push({ use: 'nope' }, { use: 'stance', weight: 0, when: { hpBelow: 2 } });
      behavior.picks = { pool: ['nope'], weights: { quickstep: 0 }, rounds: { 1: { add: 'quickstep' }, 3: { add: 'nope' }, 2: {} } };
      byId(c, 'quickstep').counters = ['nope'];
    });
    expect(problems).toEqual([
      'ENEMIES.thief.behavior.rotation[1].use: "nope" is neither a technique in ENEMY_TECHNIQUES nor an active kind (attack, stance, rest)',
      'ENEMIES.thief.behavior.rotation[2].weight: must be > 0 (is 0)',
      'ENEMIES.thief.behavior.rotation[2].when.hpBelow: must be 0 to 1 (is 2)',
      'ENEMIES.thief.behavior.picks.pool: no technique "nope" in ENEMY_TECHNIQUES',
      'ENEMIES.thief.behavior.picks.weights.quickstep: must be > 0 (is 0)',
      'ENEMIES.thief.behavior.picks.rounds.1: picks come before rounds 2 to 3',
      'ENEMIES.thief.behavior.picks.rounds.2: adds nothing and drops nothing',
      'ENEMIES.thief.behavior.picks.rounds.3: no technique "nope" in ENEMY_TECHNIQUES',
      `ENEMY_TECHNIQUES.quickstep.counters: no technique or passive "nope" of the player's`,
    ]);
  });

  it("catches an enemy's pacing out of range: no actions, a backwards gap, and no plain attack", () => {
    const problems = problemsWith((c) => {
      c.enemies.thief.behavior.pacing.actions = [0, 2];
      c.enemies.knight.behavior.pacing.gapMs = [800, 500];
      c.enemies.beast.behavior.rotation = [{ use: 'maul' }];
    });
    expect(problems).toEqual([
      expect.stringContaining('ENEMIES.thief.behavior.pacing.actions'),
      expect.stringContaining('ENEMIES.knight.behavior.pacing.gapMs'),
      'ENEMIES.beast.behavior.rotation: needs at least one plain attack',
    ]);
  });

  it('catches an attack with no hits', () => {
    expect(problemsWith((c) => {
      const jab = c.enemies.thief.behavior.rotation[0];
      if ('attack' in jab) jab.attack.hits = [];
    })).toEqual([expect.stringContaining('needs at least one hit')]);
  });
  it("catches the knight's techniques out of range", () => {
    const problems = problemsWith((c) => {
      c.enemyTechniques['test-armor'] = { name: 'Armor', icon: '🛡️', description: 'Armor.', effect: { kind: 'armor', reduction: 3, bands: 0, width: [40, 70] } };
      const vigil = byId(c, 'vigil').effect;
      if (vigil.kind === 'stance') vigil.breakCharge = 2;
      byId(c, 'momentum').effect = { kind: 'momentum', perStack: 0.4, maxStacks: 3 };
      const oath = byId(c, 'oathblade').effect;
      if (oath.kind === 'attack') oath.attack.superArmor = 1.5;
    });
    expect(problems).toEqual(expect.arrayContaining([
      'ENEMY_TECHNIQUES.test-armor.bands: must be a whole number, 1 to 6 (is 0)',
      'ENEMY_TECHNIQUES.vigil.breakCharge: must be 0 to 1 (is 2)',
      'ENEMY_TECHNIQUES.momentum.perStack: must be over 0, and perStack × maxStacks under 1 (is 0.4 × 3)',
      'ENEMY_TECHNIQUES.oathblade "Oathblade".superArmor: must be 0 to 1 (is 1.5)',
    ]));
  });

  it("catches Rena's techniques out of range: a draw hidden its whole wind-up, a crit zone wider than its arc, a turn after it lands", () => {
    const problems = problemsWith((c) => {
      const draw = byId(c, 'iai').effect;
      if (draw.kind === 'attack') {
        draw.attack.hiddenMs = 2250;
        draw.attack.hits[0].critWidth = 40;
      }
      const swallow = byId(c, 'swallow-return').effect;
      if (swallow.kind === 'attack') swallow.attack.turn = { afterMs: 1950, by: 360 };
      const tea = byId(c, 'tea-time').effect;
      if (tea.kind === 'attack') tea.attack.heal = 0;
    });
    expect(problems).toEqual(expect.arrayContaining([
      'ENEMY_TECHNIQUES.iai "Severing Draw".hiddenMs: 2250 hides hit 1 for its whole wind-up (2250); it would land unseen',
      'ENEMY_TECHNIQUES.iai "Severing Draw" hit 1.critWidth: must be 0 to its width 30 (is 40)',
      'ENEMY_TECHNIQUES.swallow-return "Swallow Return".turn.by: must be over 0 and under 360 (is 360)',
      'ENEMY_TECHNIQUES.swallow-return "Swallow Return".turn.afterMs: 1950 turns hit 1 only once it has landed (1950)',
      'ENEMY_TECHNIQUES.tea-time "Tea Time".heal: must be > 0 (is 0)',
    ]));
  });
});
