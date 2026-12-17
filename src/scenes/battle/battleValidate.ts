import * as battle from '../../data/battle';
import * as enemies from '../../data/enemies';
import * as look from '../../data/battleLook';
import type { ActionDef, EnemyAttackDef, EnemyDef, EnemyTechniqueDef, LimbDef, LimbId, Loadout, PassiveDef, PlayerTuning, TechniqueDef } from '../../model/battle/types';
import { ACTIVE_EFFECTS, effectModule, isActiveEffect, type Checks } from '../../model/battle/effects';
import { LIMB_ORDER } from '../../model/battle/types';
import { angleBetween } from '../../model/battle/ring';

/** What battle data can point at, by key. */
export interface BattleAssets {
  fx: string[];
  sounds: string[];
  music: string[];
  /** Image keys, as `images/` paths: `characters/thief`, `backgrounds/forest`. */
  images: string[];
  /** Every story's ink source, by key. */
  stories: Record<string, string>;
}

type Juice = look.Juice;

/** Everything in `data/battle.ts` that can be wrong in ways TypeScript doesn't catch. */
export interface BattleContent {
  player: PlayerTuning;
  limbs: Record<LimbId, LimbDef>;
  /** Every player active, by ID. */
  techniques: Record<string, TechniqueDef>;
  /** Each quadrant's basic action. */
  basics: Record<LimbId, TechniqueDef>;
  /** Out of the game, kept to bring back. */
  stored: Record<string, TechniqueDef>;
  passives: Record<string, PassiveDef>;
  opening: Loadout;
  enemyTechniques: Record<string, EnemyTechniqueDef>;
  /** Enemy techniques out of the game, kept to bring back: checked, never picked. */
  storedEnemyTechniques: Record<string, EnemyTechniqueDef>;
  enemies: Record<string, EnemyDef>;
  /** What an enemy dressed as someone else says between rounds. */
  dressedStory: string;
  juice: Record<string, Juice>;
  /** How long each moment freezes the battle, in ms. */
  hitStop: Record<string, number>;
  /** One-off sound keys the battle plays, by name. */
  sounds: Record<string, string>;
}

/** The battle data as it is. */
export const BATTLE_CONTENT: BattleContent = {
  player: battle.PLAYER,
  limbs: battle.LIMBS,
  techniques: battle.TECHNIQUES,
  basics: battle.BASICS,
  stored: battle.STORED_TECHNIQUES,
  passives: battle.PASSIVES,
  opening: battle.OPENING_LOADOUT,
  enemyTechniques: enemies.ENEMY_TECHNIQUES,
  storedEnemyTechniques: enemies.STORED_ENEMY_TECHNIQUES,
  enemies: enemies.ENEMIES,
  dressedStory: enemies.DRESSED_ROUND_STORY,
  juice: {
    ...Object.fromEntries(Object.entries(look.STRIKE_JUICE).map(([k, v]) => [`STRIKE_JUICE.${k}`, v])),
    ...Object.fromEntries(Object.entries(look.HURT_JUICE).map(([k, v]) => [`HURT_JUICE.${k}`, v])),
    ...Object.fromEntries(Object.entries(look.DEFEND_JUICE).map(([k, v]) => [`DEFEND_JUICE.${k}`, v])),
    CAST_JUICE: look.CAST_JUICE,
    STAGGER_JUICE: look.STAGGER_JUICE,
  },
  hitStop: battle.HIT_STOP_MS,
  sounds: Object.fromEntries(Object.entries(look.SOUNDS).map(([k, v]) => [`SOUNDS.${k}`, v])),
};

/**
 * Checks what TypeScript can't in `data/battle.ts`: FX, sounds, music and art
 * exist, numbers (the player's costs and income too) are in range, limbs don't overlap, loadouts name real
 * techniques (one active a limb), enemy techniques name real limbs. Boot calls it, so bad battle data
 * fails at startup instead of halfway through a fight. Returns the problems, one line each.
 */
export function checkBattleData(content: BattleContent, assets: BattleAssets): string[] {
  const problems: string[] = [];
  const fail = (where: string, problem: string) => problems.push(`${where}: ${problem}`);
  const fx = new Set(assets.fx);
  const sounds = new Set(assets.sounds);
  const music = new Set(assets.music);
  const images = new Set(assets.images);
  const limbs = new Set<string>(LIMB_ORDER);

  const positive = (where: string, value: number) => {
    if (!(value > 0)) fail(where, `must be > 0 (is ${value})`);
  };
  const notNegative = (where: string, value: number) => {
    if (!(value >= 0)) fail(where, `can't be negative (is ${value})`);
  };
  const sound = (where: string, key: string) => {
    if (!sounds.has(key)) fail(where, `no sound "${key}" in src/assets/audio/sfx`);
  };
  const range = (where: string, [min, max]: [number, number]) => {
    notNegative(where, min);
    if (min > max) fail(where, `min ${min} is more than max ${max}`);
  };
  const limb = (where: string, id: string) => {
    if (!limbs.has(id)) fail(where, `no limb "${id}" (limbs: ${LIMB_ORDER.join(', ')})`);
  };
  /** An action's tap and hold: in range, and at least one of them. */
  const action = (where: string, def: ActionDef) => {
    if (!def.tap && !def.hold) fail(where, 'does nothing: it needs a tap, a hold, or both');
    if (def.indicatorSpeed !== undefined) positive(`${where}.indicatorSpeed`, def.indicatorSpeed);
    if (def.tap?.kind === 'blow') {
      const { blow } = def.tap;
      notNegative(`${where}.tap.blow.damage`, blow.damage);
      notNegative(`${where}.tap.blow.critDamage`, blow.critDamage);
      notNegative(`${where}.tap.blow.clashFactor`, blow.clashFactor);
      if (blow.breakMultiplier !== undefined && !(blow.breakMultiplier >= 1)) fail(`${where}.tap.blow.breakMultiplier`, `must be at least 1 (is ${blow.breakMultiplier})`);
    }
    if (def.hold?.kind === 'guard') {
      if (!(def.hold.takes >= 0 && def.hold.takes <= 1)) fail(`${where}.hold.takes`, `must be 0 to 1 (is ${def.hold.takes})`);
      positive(`${where}.hold.maxMs`, def.hold.maxMs);
    }
    if (def.hold?.kind === 'charge') {
      const charge = def.hold;
      positive(`${where}.hold.chargeMs`, charge.chargeMs);
      notNegative(`${where}.hold.damage`, charge.damage);
      if (charge.maxDamage < charge.damage) fail(`${where}.hold.maxDamage`, `${charge.maxDamage} is less than damage ${charge.damage}`);
      notNegative(`${where}.hold.critBonus`, charge.critBonus);
      notNegative(`${where}.hold.clashFactor`, charge.clashFactor);
      positive(`${where}.hold.maxIndicatorSpeed`, charge.maxIndicatorSpeed);
    }
  };

  // the player
  const { player } = content;
  positive('PLAYER.health', player.health);
  positive('PLAYER.indicatorSpeed', player.indicatorSpeed);
  positive('PLAYER.holdMs', player.holdMs);
  notNegative('PLAYER.attackCritWidth', player.attackCritWidth);
  /** A mana income: at least one round's, whole numbers, none negative. */
  const income = (where: string, list: number[]) => {
    if (list.length === 0) fail(where, 'needs at least one round\'s income');
    list.forEach((n, i) => {
      if (!(Number.isInteger(n) && n >= 0)) fail(`${where}[${i}]`, `must be a whole number, at least 0 (is ${n})`);
    });
  };
  /** What fielding something costs: a whole number, at least 0. */
  const cost = (where: string, n: number) => {
    if (!(Number.isInteger(n) && n >= 0)) fail(where, `must be a whole number, at least 0 (is ${n})`);
  };
  income('PLAYER.income', player.income);

  // limbs
  const limbEntries = Object.entries(content.limbs);
  limbEntries.forEach(([id, zone], i) => {
    const where = `LIMBS.${id}`;
    if (!(zone.angle >= 0 && zone.angle < 360)) fail(`${where}.angle`, `must be 0 to under 360 (is ${zone.angle})`);
    positive(`${where}.width`, zone.width);
    positive(`${where}.critWidth`, zone.critWidth);
    if (zone.critWidth > zone.width) fail(`${where}.critWidth`, `${zone.critWidth} is wider than its width ${zone.width}`);
    for (const [otherId, other] of limbEntries.slice(i + 1)) {
      if (angleBetween(zone.angle, other.angle) < (zone.width + other.width) / 2) fail(where, `overlaps "${otherId}"`);
    }
  });

  // the player's techniques: every active (and the stored ones, checked just the same), every passive
  const technique = (where: string, def: TechniqueDef) => {
    if (!def.description.trim()) fail(`${where}.description`, 'needs a description: the pick shows it');
    cost(`${where}.cost`, def.cost);
    notNegative(`${where}.refillMs`, def.refillMs);
    if (def.charges !== undefined && !(Number.isInteger(def.charges) && def.charges >= 1)) fail(`${where}.charges`, `${def.charges} isn't a whole number of uses, 1 or more`);
    action(where, def);
    const { uses } = def;
    if (uses.kind === 'taps' && !(Number.isInteger(uses.count) && uses.count >= 1)) fail(`${where}.uses.count`, `must be a whole number, at least 1 (is ${uses.count})`);
    if (uses.kind === 'zone') {
      positive(`${where}.uses.indicatorSpeed`, uses.indicatorSpeed);
      if (def.tap?.kind !== 'blow') fail(`${where}.uses`, 'a zone needs a blow to tap');
    }
    if (uses.kind === 'gauge') {
      positive(`${where}.uses.ms`, uses.ms);
      positive(`${where}.uses.refillMs`, uses.refillMs);
      if (uses.startMs !== undefined && !(uses.startMs >= 0 && uses.startMs <= uses.ms)) fail(`${where}.uses.startMs`, `must be from 0 to ms (${uses.ms}) (is ${uses.startMs})`);
      if (def.hold?.kind !== 'sprint') fail(`${where}.uses`, 'a gauge is drained by a sprint: it needs a sprint to hold');
    } else if (uses.kind !== 'once' && !def.tap) fail(`${where}.uses`, `"${uses.kind}" counts taps, but it has no tap`);
    if (def.hold?.kind === 'sprint') {
      positive(`${where}.hold.indicatorSpeed`, def.hold.indicatorSpeed);
      if (uses.kind !== 'gauge') fail(`${where}.hold`, 'a sprint needs a gauge to drain (uses "gauge"), or it runs forever');
    }
  };
  for (const quadrant of LIMB_ORDER) {
    technique(`BASICS.${quadrant}`, content.basics[quadrant]);
    if (content.basics[quadrant].cost !== 0) fail(`BASICS.${quadrant}.cost`, `basics are free (is ${content.basics[quadrant].cost})`);
  }
  for (const [id, def] of Object.entries(content.techniques)) technique(`TECHNIQUES.${id}`, def);
  for (const [id, def] of Object.entries(content.stored)) {
    technique(`STORED_TECHNIQUES.${id}`, def);
    if (id in content.techniques) fail(`STORED_TECHNIQUES.${id}`, 'is in TECHNIQUES too');
  }
  for (const [id, def] of Object.entries(content.passives)) {
    const where = `PASSIVES.${id}`;
    limb(`${where}.limb`, def.limb);
    if (!def.icon) fail(`${where}.icon`, 'needs an icon');
    if (!def.description.trim()) fail(`${where}.description`, 'needs a description: the pick shows it');
    cost(`${where}.cost`, def.cost);
    const { effect } = def;
    if (effect.kind === 'armor') positive(`${where}.reduction`, effect.reduction);
    if (effect.kind === 'cooldown' || effect.kind === 'focus') positive(`${where}.multiplier`, effect.multiplier);
    if (effect.kind === 'second-wind') positive(`${where}.heal`, effect.heal);
  }
  // the opening: real actives, none twice; real passives
  const { opening } = content;
  const openingIds = new Set<string>();
  for (const quadrant of LIMB_ORDER) {
    const id = opening.actives[quadrant];
    if (id === undefined) continue;
    if (!content.techniques[id]) fail(`OPENING_LOADOUT.actives.${quadrant}`, `no active "${id}" in TECHNIQUES`);
    if (openingIds.has(id)) fail(`OPENING_LOADOUT.actives.${quadrant}`, `"${id}" is on two quadrants`);
    openingIds.add(id);
  }
  for (const id of opening.passives) if (!content.passives[id]) fail('OPENING_LOADOUT.passives', `no passive "${id}" in PASSIVES`);

  // juice
  for (const [name, juice] of Object.entries(content.juice)) {
    if (!fx.has(juice.fx)) fail(`${name}.fx`, `no FX "${juice.fx}" in data/fx.ts`);
    if (juice.sound !== undefined) sound(`${name}.sound`, juice.sound);
    if (juice.shakePx !== undefined) notNegative(`${name}.shakePx`, juice.shakePx);
    if (juice.shakeMs !== undefined) positive(`${name}.shakeMs`, juice.shakeMs);
  }
  for (const [name, key] of Object.entries(content.sounds)) sound(name, key);
  for (const [name, ms] of Object.entries(content.hitStop)) notNegative(`HIT_STOP_MS.${name}`, ms);

  // enemies
  const attack = (where: string, def: EnemyAttackDef) => {
    if (def.hits.length === 0) fail(where, 'needs at least one hit');
    def.hits.forEach((hit, i) => {
      const h = `${where} hit ${i + 1}`;
      if (!(hit.width > 0 && hit.width < 360)) fail(`${h}.width`, `must be over 0 and under 360 (is ${hit.width})`);
      positive(`${h}.windupMs`, hit.windupMs);
      notNegative(`${h}.damage`, hit.damage);
    });
    if (def.superArmor !== undefined && !(def.superArmor >= 0 && def.superArmor <= 1)) fail(`${where}.superArmor`, `must be 0 to 1 (is ${def.superArmor})`);
    if (def.staggerMs !== undefined) notNegative(`${where}.staggerMs`, def.staggerMs);
    if (def.heal !== undefined) positive(`${where}.heal`, def.heal);
    if (def.hiddenMs !== undefined) {
      notNegative(`${where}.hiddenMs`, def.hiddenMs);
      // something has to show: a draw is hidden only until its last moments
      for (const [i, hit] of def.hits.entries()) {
        if (def.hiddenMs >= hit.windupMs) fail(`${where}.hiddenMs`, `${def.hiddenMs} hides hit ${i + 1} for its whole wind-up (${hit.windupMs}); it would land unseen`);
      }
    }
    if (def.turn) {
      const { afterMs, by } = def.turn;
      if (!(by > 0 && by < 360)) fail(`${where}.turn.by`, `must be over 0 and under 360 (is ${by})`);
      notNegative(`${where}.turn.afterMs`, afterMs);
      // it has to turn before it lands, with time left to answer it
      for (const [i, hit] of def.hits.entries()) {
        if (afterMs >= hit.windupMs) fail(`${where}.turn.afterMs`, `${afterMs} turns hit ${i + 1} only once it has landed (${hit.windupMs})`);
      }
    }
    for (const [i, hit] of def.hits.entries()) {
      if (hit.critWidth !== undefined && !(hit.critWidth >= 0 && hit.critWidth <= hit.width)) fail(`${where} hit ${i + 1}.critWidth`, `must be 0 to its width ${hit.width} (is ${hit.critWidth})`);
    }
  };
  /** What an enemy effect's module checks its numbers with. */
  const checks: Checks = {
    fail,
    positive,
    notNegative,
    range,
    whole: (where, value, min, max) => {
      if (!(Number.isInteger(value) && value >= min && value <= max)) fail(where, `must be a whole number, ${min} to ${max} (is ${value})`);
    },
    attack,
  };
  /** A story told between rounds: it exists, with a knot `round_<n>` for every round after the first. */
  const roundStory = (where: string, key: string, rounds: number) => {
    const source = assets.stories[key];
    if (source === undefined) {
      fail(where, `no story "${key}" in src/assets/scripts/stories`);
      return;
    }
    for (let round = 2; round <= rounds; round++) {
      if (!new RegExp(`^\\s*===\\s*round_${round}\\s*=*\\s*$`, 'm').test(source)) fail(where, `"${key}" has no knot round_${round}`);
    }
  };
  roundStory('DRESSED_ROUND_STORY', content.dressedStory, Math.max(1, ...Object.values(content.enemies).map((enemy) => enemy.rounds)));
  for (const [id, enemy] of Object.entries(content.enemies)) {
    const where = `ENEMIES.${id}`;
    if (!images.has(`characters/${enemy.character}`)) fail(`${where}.character`, `no art "characters/${enemy.character}" in src/assets/images`);
    if (!images.has(`backgrounds/${enemy.background}`)) fail(`${where}.background`, `no image "backgrounds/${enemy.background}" in src/assets/images`);
    if (!music.has(enemy.music)) fail(`${where}.music`, `no song "${enemy.music}" in src/assets/audio/music`);
    positive(`${where}.health`, enemy.health);
    const { behavior } = enemy;
    range(`${where}.behavior.openingMs`, behavior.openingMs);
    range(`${where}.behavior.pacing.gapMs`, behavior.pacing.gapMs);
    range(`${where}.behavior.pacing.restMs`, behavior.pacing.restMs);
    const [fewest, most] = behavior.pacing.actions;
    if (!(Number.isInteger(fewest) && Number.isInteger(most) && fewest >= 1 && fewest <= most)) {
      fail(`${where}.behavior.pacing.actions`, `must be whole numbers, at least 1, min no more than max (is [${fewest}, ${most}])`);
    }
    // its moves: real techniques or active kinds, weights over 0, shares 0 to 1
    behavior.moves.forEach((rule, i) => {
      const m = `${where}.behavior.moves[${i}]`;
      if (!content.enemyTechniques[rule.use] && !(ACTIVE_EFFECTS as readonly string[]).includes(rule.use)) fail(`${m}.use`, `"${rule.use}" is neither a technique in ENEMY_TECHNIQUES nor an active kind (${ACTIVE_EFFECTS.join(', ')})`);
      if (rule.weight !== undefined) positive(`${m}.weight`, rule.weight);
      for (const key of ['hpBelow', 'hpAbove', 'playerHpBelow'] as const) {
        const share = rule.when?.[key];
        if (share !== undefined && !(share >= 0 && share <= 1)) fail(`${m}.when.${key}`, `must be 0 to 1 (is ${share})`);
      }
    });
    // its picks: real techniques, weights over 0, set picks for rounds it has
    const { picks } = behavior;
    for (const id of picks.pool ?? []) if (!content.enemyTechniques[id]) fail(`${where}.behavior.picks.pool`, `no technique "${id}" in ENEMY_TECHNIQUES`);
    for (const [id, weight] of Object.entries(picks.weights ?? {})) {
      if (!content.enemyTechniques[id]) fail(`${where}.behavior.picks.weights`, `no technique "${id}" in ENEMY_TECHNIQUES`);
      positive(`${where}.behavior.picks.weights.${id}`, weight);
    }
    for (const [round, id] of Object.entries(picks.rounds ?? {})) {
      const n = Number(round);
      if (!(Number.isInteger(n) && n >= 2 && n <= enemy.rounds)) fail(`${where}.behavior.picks.rounds`, `round ${round}: picks come before rounds 2 to ${enemy.rounds}`);
      if (!content.enemyTechniques[id]) fail(`${where}.behavior.picks.rounds`, `no technique "${id}" in ENEMY_TECHNIQUES`);
    }
    if (!(Number.isInteger(enemy.rounds) && enemy.rounds >= 1)) fail(`${where}.rounds`, `must be a whole number, at least 1 (is ${enemy.rounds})`);
    if (behavior.rotation.length === 0) fail(`${where}.behavior.rotation`, 'needs at least one attack');
    for (const def of behavior.rotation) attack(`${where} "${def.name}"`, def);
    roundStory(`${where}.story`, enemy.story, enemy.rounds);
    if (enemy.pose !== undefined && !images.has(`stills/${enemy.pose}`)) fail(`${where}.pose`, `no still "stills/${enemy.pose}" in src/assets/images`);

    // its opening: at least one technique, at most one active per limb
    if (enemy.techniques.length === 0) fail(`${where}.techniques`, 'needs at least one technique');
    const activeLimbs = new Set<string>();
    for (const id of enemy.techniques) {
      const technique = content.enemyTechniques[id];
      if (!technique) {
        fail(`${where}.techniques`, `no technique "${id}" in ENEMY_TECHNIQUES`);
        continue;
      }
      if (!isActiveEffect(technique.effect)) continue;
      if (activeLimbs.has(technique.limb)) fail(`${where}.techniques`, `two actives on "${technique.limb}"; one per limb`);
      activeLimbs.add(technique.limb);
    }
  }

  // every enemy technique, stored ones too
  const enemyTechniques = [
    ...Object.entries(content.enemyTechniques).map(([id, technique]) => [`ENEMY_TECHNIQUES.${id}`, technique] as const),
    ...Object.entries(content.storedEnemyTechniques).map(([id, technique]) => [`STORED_ENEMY_TECHNIQUES.${id}`, technique] as const),
  ];
  for (const id of Object.keys(content.storedEnemyTechniques)) {
    if (id in content.enemyTechniques) fail(`STORED_ENEMY_TECHNIQUES.${id}`, 'is in ENEMY_TECHNIQUES too');
  }
  for (const [t, technique] of enemyTechniques) {
    limb(`${t}.limb`, technique.limb);
    if (!technique.icon) fail(`${t}.icon`, 'needs an icon');
    if (!technique.description.trim()) fail(`${t}.description`, "needs a description: the enemy's tab shows it");
    positive(`${t}.breakDamage`, technique.breakDamage);
    for (const id of technique.counters ?? []) if (!content.techniques[id] && !content.stored[id] && !content.passives[id]) fail(`${t}.counters`, `no technique or passive "${id}" of the player's`);
    effectModule(technique.effect).check(technique.effect, t, checks);
  }

  return problems;
}
