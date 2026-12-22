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
      c.enemies.knight.music = 'nope';
      c.enemies.knight.character = 'nope';
      c.enemies.knight.background = 'nope';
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

  it('catches a loadout with an action that isn\'t there, or the wrong number of stances or slots', () => {
    expect(problemsWith((c) => (c.loadouts.OPENING_LOADOUT.stances[0] = ['attack', 'attack', 'nope', null]))).toEqual([
      'OPENING_LOADOUT.stances[0][2]: no action "nope" in TECHNIQUES or BASICS',
    ]);
    expect(problemsWith((c) => (c.loadouts.TEST_LOADOUT.stances[1] = ['attack']))).toEqual(['TEST_LOADOUT.stances[1]: needs 4 slots, null for an empty one (has 1)']);
    expect(problemsWith((c) => c.loadouts.OPENING_LOADOUT.stances.pop())).toEqual(['OPENING_LOADOUT.stances: needs 3 stances (has 2)']);
  });

  it('catches a sprint with no drain, a drain with no hold, and costs past the whole bar or in pieces', () => {
    const problems = problemsWith((c) => {
      delete c.techniques.sprint.atbPerSecond;
      c.basics.attack.atbPerSecond = 1;
      c.techniques.deathblow.atb = 7;
      c.basics.magic.atb = 0.3;
      c.player.atb.refillMs = 0;
    });
    expect(problems).toEqual([
      'PLAYER.atb.refillMs: must be > 0 (is 0)',
      'BASICS.attack.atbPerSecond: drains while held, but it has no hold',
      'BASICS.magic.atb: must be whole bars, at least 1 (0 only for a hold that drains) (is 0.3)',
      'TECHNIQUES.deathblow.atb: 7 is more than the whole bar (6)',
      'TECHNIQUES.sprint.atb: must be whole bars, at least 1 (0 only for a hold that drains) (is 0)',
      'TECHNIQUES.sprint.atbPerSecond: a sprint needs a drain, or it runs forever',
    ]);
  });

  it('catches thorns out of range', () => {
    const problems = problemsWith((c) => {
      c.enemyTechniques['razor-wire'].effect = { kind: 'thorns', damagePerSecond: 0, bands: 7, width: [20, 10] };
    });
    expect(problems).toEqual([
      'ENEMY_TECHNIQUES.razor-wire.damagePerSecond: must be > 0 (is 0)',
      'ENEMY_TECHNIQUES.razor-wire.bands: must be a whole number, 1 to 6 (is 7)',
      expect.stringContaining('ENEMY_TECHNIQUES.razor-wire.width'),
    ]);
  });

  it('catches an enemy that opens with nothing', () => {
    expect(problemsWith((c) => (c.enemies.knight.techniques = []))).toEqual(['ENEMIES.knight.techniques: needs at least one technique']);
  });

  it("catches the player's tuning, Stagger and casts out of range", () => {
    const problems = problemsWith((c) => {
      c.player.castThreshold = 0;
      c.player.exhaustedTakes = -1;
      const magic = c.basics.magic.use;
      if (magic.kind === 'magic') magic.channelMs = 0;
    });
    expect(problems).toEqual([
      'PLAYER.exhaustedTakes: must be > 0 (is -1)',
      'PLAYER.castThreshold: must be > 0 (is 0)',
      'BASICS.magic.use.channelMs: must be > 0 (is 0)',
    ]);
  });

  it("catches an attack aimed at the indicator that it can't reach before it lands", () => {
    const problems = problemsWith((c) => {
      const jab = c.enemies.knight.behavior.strings.flatMap(({ moves }) => moves).find((move) => 'name' in move && move.name === 'Grip Jab')!;
      if ('name' in jab) jab.hits[0].offset = 200;
    });
    expect(problems).toEqual([expect.stringMatching(/^ENEMIES\.knight "Grip Jab" hit 1: can't be reached in time/)]);
  });

  it('catches a narrowing out of range', () => {
    expect(problemsWith((c) => (byId(c, 'razor-edge').effect = { kind: 'narrow', multiplier: 1.5 }))).toEqual(['ENEMY_TECHNIQUES.razor-edge.multiplier: must be over 0, at most 1 (is 1.5)']);
  });

  it('catches an enemy technique with no description', () => {
    expect(problemsWith((c) => (c.enemyTechniques.maul.description = ''))).toEqual([`ENEMY_TECHNIQUES.maul.description: needs a description: the enemy's list shows it`]);
  });

  it('catches an action with no description', () => {
    expect(problemsWith((c) => (c.techniques.deathblow.description = ' '))).toEqual(['TECHNIQUES.deathblow.description: needs a description: the loadout shows it']);
  });

  it('catches a charge out of range', () => {
    const problems = problemsWith((c) => {
      const { use } = c.techniques.charge;
      if (use.kind === 'hold' && use.hold.kind === 'charge') use.hold.maxDamage = 1;
    });
    expect(problems).toEqual([expect.stringContaining('TECHNIQUES.charge.use.hold.maxDamage')]);
  });

  it('catches a passive with no icon', () => {
    expect(problemsWith((c) => (c.passives['iron-skin'].icon = ''))).toEqual(['PASSIVES.iron-skin.icon: needs an icon']);
  });

  it('catches a negative hit-stop', () => {
    expect(problemsWith((c) => (c.hitStop.crit = -1))).toEqual(['HIT_STOP_MS.crit: can\'t be negative (is -1)']);
  });

  it('catches a missing story between rounds, or a round it has no knot for', () => {
    expect(problemsWith((c) => (c.enemies.knight.story = 'nope'))).toEqual(['ENEMIES.knight.story: no story "nope" in src/assets/scripts/stories']);
    expect(problemsWith((c) => (c.enemies.knight.rounds = 4))).toEqual([
      'DRESSED_ROUND_STORY: "battle-rounds" has no knot round_4',
      'ENEMIES.knight.story: "battle-knight" has no knot round_4',
    ]);
  });

  it('catches a pose with no still', () => {
    expect(problemsWith((c) => (c.enemies.knight.pose = 'nope'))).toEqual([
      'ENEMIES.knight.pose: no still "stills/nope" in src/assets/images',
    ]);
  });

  it('catches strings and picks that name nothing, and numbers out of range', () => {
    const problems = problemsWith((c) => {
      const { behavior } = c.enemies.knight;
      behavior.strings.push({ moves: [{ use: 'nope' }] }, { moves: [{ use: 'stance' }], waits: 0, apart: 1.5, when: { hpBelow: 2 } }, { moves: [] });
      behavior.picks = { pool: ['nope'], weights: { quickstep: 0 }, rounds: { 1: { add: 'quickstep' }, 3: { add: 'nope' }, 2: {} } };
      byId(c, 'quickstep').counters = ['nope'];
    });
    expect(problems).toEqual([
      'ENEMIES.knight.behavior.strings[6].moves[0].use: "nope" is neither a technique in ENEMY_TECHNIQUES nor an active kind (attack, stance, rest)',
      expect.stringContaining('ENEMIES.knight.behavior.strings[7].waits: must be a whole number'),
      expect.stringContaining('ENEMIES.knight.behavior.strings[7].apart: must be a whole number'),
      'ENEMIES.knight.behavior.strings[7].when.hpBelow: must be 0 to 1 (is 2)',
      'ENEMIES.knight.behavior.strings[8].moves: needs at least one move',
      'ENEMIES.knight.behavior.picks.pool: no technique "nope" in ENEMY_TECHNIQUES',
      'ENEMIES.knight.behavior.picks.weights.quickstep: must be > 0 (is 0)',
      'ENEMIES.knight.behavior.picks.rounds.1: picks come before rounds 2 to 3',
      'ENEMIES.knight.behavior.picks.rounds.2: adds nothing and drops nothing',
      'ENEMIES.knight.behavior.picks.rounds.3: no technique "nope" in ENEMY_TECHNIQUES',
      `ENEMY_TECHNIQUES.quickstep.counters: no technique or passive "nope" of the player's`,
    ]);
  });

  it("catches an enemy's gaps back to front, and strings it could be without", () => {
    expect(problemsWith((c) => (c.enemies.knight.behavior.pacing.gapMs = [800, 500]))).toEqual([expect.stringContaining('ENEMIES.knight.behavior.pacing.gapMs')]);
    const without = expect.arrayContaining([expect.stringContaining('ENEMIES.knight.behavior.strings: needs at least one it can always do')]);
    // Trinity Edge comes only with her third HP bar; the others here have conditions
    expect(problemsWith((c) => (c.enemies.knight.behavior.strings = c.enemies.knight.behavior.strings.slice(0, 3)))).toEqual(without);
    expect(problemsWith((c) => (c.enemies.knight.behavior.strings = [{ moves: [{ use: 'trinity-edge' }] }]))).toEqual(without);
  });

  it('catches an attack with no hits', () => {
    expect(problemsWith((c) => {
      const jab = c.enemies.knight.behavior.strings.flatMap(({ moves }) => moves).find((move) => 'name' in move && move.name === 'Grip Jab')!;
      if ('name' in jab) jab.hits = [];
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
