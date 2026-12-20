import * as battle from '../../data/battle';
import * as enemies from '../../data/enemies';
import * as look from '../../data/battleLook';
import type { ActionDef, EnemyAttackDef, EnemyDef, EnemyTechniqueDef, Loadout, PassiveDef, PlayerTuning, TechniqueDef, ZoneDef } from '../../model/battle/types';
import { ACTIVE_EFFECTS, effectModule, type Checks } from '../../model/battle/effects';
import { SLOT_COUNT } from '../../model/battle/types';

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
  /** The enemy's hit zones. */
  zones: ZoneDef[];
  /** Every player active, by ID. */
  techniques: Record<string, TechniqueDef>;
  /** The basics, by ID. */
  basics: Record<string, TechniqueDef>;
  passives: Record<string, PassiveDef>;
  opening: Loadout;
  enemyTechniques: Record<string, EnemyTechniqueDef>;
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
  zones: battle.ZONES,
  techniques: battle.TECHNIQUES,
  basics: battle.BASICS,
  passives: battle.PASSIVES,
  opening: battle.OPENING_LOADOUT,
  enemyTechniques: enemies.ENEMY_TECHNIQUES,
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
 * exist, numbers (the player's costs, ATB and income too) are in range, zones fit the ring, loadouts name
 * real techniques, rotations name real actives. Boot calls it, so bad battle data
 * fails at startup instead of halfway through a fight. Returns the problems, one line each.
 */
export function checkBattleData(content: BattleContent, assets: BattleAssets): string[] {
  const problems: string[] = [];
  const fail = (where: string, problem: string) => problems.push(`${where}: ${problem}`);
  const fx = new Set(assets.fx);
  const sounds = new Set(assets.sounds);
  const music = new Set(assets.music);
  const images = new Set(assets.images);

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
  /** Hit zones: each over 0 and under 360 wide, its crit band 0 to its width. */
  const zones = (where: string, list: readonly ZoneDef[]) => {
    list.forEach((zone, i) => {
      const z = `${where}[${i}]`;
      if (!(zone.width > 0 && zone.width < 360)) fail(`${z}.width`, `must be over 0 and under 360 (is ${zone.width})`);
      if (!(zone.critWidth >= 0 && zone.critWidth <= zone.width)) fail(`${z}.critWidth`, `must be 0 to its width ${zone.width} (is ${zone.critWidth})`);
    });
  };
  /** An action's tap and hold: in range, and at least one of them. */
  const action = (where: string, def: ActionDef) => {
    if (!def.tap && !def.hold) fail(where, 'does nothing: it needs a tap, a hold, or both');
    if (def.indicatorSpeed !== undefined) positive(`${where}.indicatorSpeed`, def.indicatorSpeed);
    if (def.tap?.kind === 'blow') {
      const { blow } = def.tap;
      notNegative(`${where}.tap.blow.damage`, blow.damage);
      notNegative(`${where}.tap.blow.critDamage`, blow.critDamage);
    }
    if (def.hold?.kind === 'guard') {
      if (!(def.hold.takes >= 0 && def.hold.takes <= 1)) fail(`${where}.hold.takes`, `must be 0 to 1 (is ${def.hold.takes})`);
      if (def.hold.maxMs !== undefined) positive(`${where}.hold.maxMs`, def.hold.maxMs);
    }
    if (def.hold?.kind === 'charge') {
      const charge = def.hold;
      positive(`${where}.hold.chargeMs`, charge.chargeMs);
      notNegative(`${where}.hold.damage`, charge.damage);
      if (charge.maxDamage < charge.damage) fail(`${where}.hold.maxDamage`, `${charge.maxDamage} is less than damage ${charge.damage}`);
      notNegative(`${where}.hold.critBonus`, charge.critBonus);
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
  if (!(Number.isInteger(player.atb.bars) && player.atb.bars >= 1)) fail('PLAYER.atb.bars', `must be a whole number, at least 1 (is ${player.atb.bars})`);
  positive('PLAYER.atb.refillMs', player.atb.refillMs);
  notNegative('PLAYER.evade.atb', player.evade.atb);
  notNegative('PLAYER.block.atbPerDamage', player.block.atbPerDamage);
  positive('PLAYER.block.atbPerSecond', player.block.atbPerSecond);
  zones('ZONES', content.zones);
  if (content.zones.length === 0) fail('ZONES', 'needs at least one: there would be nothing to hit');

  // the player's techniques: every active and basic, every passive
  const technique = (where: string, def: TechniqueDef) => {
    if (!def.description.trim()) fail(`${where}.description`, 'needs a description: the pick shows it');
    cost(`${where}.cost`, def.cost);
    if (!Number.isInteger(def.atb) || def.atb < 0) fail(`${where}.atb`, `must be a whole number of bars, 0 or more (is ${def.atb})`);
    if (def.atb > player.atb.bars) fail(`${where}.atb`, `${def.atb} is more than the whole bar (${player.atb.bars})`);
    if (def.atbPerSecond !== undefined) {
      positive(`${where}.atbPerSecond`, def.atbPerSecond);
      if (!def.hold) fail(`${where}.atbPerSecond`, 'drains while held, but it has no hold');
    }
    action(where, def);
    const { uses } = def;
    if (uses.kind === 'taps' && !(Number.isInteger(uses.count) && uses.count >= 1)) fail(`${where}.uses.count`, `must be a whole number, at least 1 (is ${uses.count})`);
    if (uses.kind === 'zone') {
      positive(`${where}.uses.indicatorSpeed`, uses.indicatorSpeed);
      if (def.tap?.kind !== 'blow') fail(`${where}.uses`, 'a zone needs a blow to tap');
    }
    if (uses.kind !== 'once' && !def.tap) fail(`${where}.uses`, `"${uses.kind}" counts taps, but it has no tap`);
    if (def.hold?.kind === 'sprint') {
      positive(`${where}.hold.indicatorSpeed`, def.hold.indicatorSpeed);
      if (!(def.atbPerSecond! > 0)) fail(`${where}.atbPerSecond`, 'a sprint needs a drain, or it runs forever');
    }
    // a spell: cast over a while; Sunder is magic, so only a spell has it
    if (def.cast) positive(`${where}.cast.ms`, def.cast.ms);
    if (def.tap?.kind === 'sunder') {
      notNegative(`${where}.tap.damage`, def.tap.damage);
      notNegative(`${where}.tap.critDamage`, def.tap.critDamage);
      if (!def.cast) fail(`${where}.tap`, 'Sunder is magic: it needs a cast');
    }
  };
  for (const [id, def] of Object.entries(content.basics)) {
    technique(`BASICS.${id}`, def);
    if (def.cost !== 0) fail(`BASICS.${id}.cost`, `basics are free (is ${def.cost})`);
    if (id in content.techniques) fail(`BASICS.${id}`, 'is in TECHNIQUES too');
  }
  for (const [id, def] of Object.entries(content.techniques)) technique(`TECHNIQUES.${id}`, def);
  for (const [id, def] of Object.entries(content.passives)) {
    const where = `PASSIVES.${id}`;
    if (!def.icon) fail(`${where}.icon`, 'needs an icon');
    if (!def.description.trim()) fail(`${where}.description`, 'needs a description: the pick shows it');
    cost(`${where}.cost`, def.cost);
    const { effect } = def;
    if (effect.kind === 'armor') positive(`${where}.reduction`, effect.reduction);
    if (effect.kind === 'refill' || effect.kind === 'focus') positive(`${where}.multiplier`, effect.multiplier);
    if (effect.kind === 'second-wind') positive(`${where}.heal`, effect.heal);
  }
  // the opening: a slot each, real actives or basics, none twice; real passives
  const { opening } = content;
  if (opening.actives.length !== SLOT_COUNT) fail('OPENING_LOADOUT.actives', `needs ${SLOT_COUNT} slots, null for an empty one (has ${opening.actives.length})`);
  const openingIds = new Set<string>();
  opening.actives.forEach((id, slot) => {
    if (id === null) return;
    if (!content.techniques[id] && !content.basics[id]) fail(`OPENING_LOADOUT.actives[${slot}]`, `no active "${id}" in TECHNIQUES or BASICS`);
    if (openingIds.has(id)) fail(`OPENING_LOADOUT.actives[${slot}]`, `"${id}" is in two slots`);
    openingIds.add(id);
  });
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
  /** An attack: its hits, and what they do. */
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
    if (def.replate && def.heal !== undefined) fail(`${where}.replate`, 'a hit can replate or heal, not both');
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
    // its cadence: bursts of whole numbers of actions, gaps and rests
    const { pacing } = behavior;
    const [fewest, most] = pacing.actions;
    if (!(Number.isInteger(fewest) && Number.isInteger(most) && fewest >= 1 && fewest <= most)) fail(`${where}.behavior.pacing.actions`, `must be whole numbers, at least 1, the first at most the second (is ${fewest}–${most})`);
    range(`${where}.behavior.pacing.gapMs`, pacing.gapMs);
    range(`${where}.behavior.pacing.restMs`, pacing.restMs);
    // its rotation: plain attacks, real actives or active kinds, weights over 0, shares 0 to 1
    if (!behavior.rotation.some((entry) => 'attack' in entry)) fail(`${where}.behavior.rotation`, 'needs at least one plain attack');
    behavior.rotation.forEach((rule, i) => {
      const m = `${where}.behavior.rotation[${i}]`;
      if ('attack' in rule) {
        attack(`${m} "${rule.attack.name}"`, rule.attack);
      } else if (!content.enemyTechniques[rule.use] && !(ACTIVE_EFFECTS as readonly string[]).includes(rule.use)) {
        fail(`${m}.use`, `"${rule.use}" is neither a technique in ENEMY_TECHNIQUES nor an active kind (${ACTIVE_EFFECTS.join(', ')})`);
      }
      if (rule.weight !== undefined) positive(`${m}.weight`, rule.weight);
      for (const key of ['hpBelow', 'hpAbove', 'playerHpBelow'] as const) {
        const share = rule.when?.[key];
        if (share !== undefined && !(share >= 0 && share <= 1)) fail(`${m}.when.${key}`, `must be 0 to 1 (is ${share})`);
      }
      if (rule.when?.platedBelow !== undefined) checks.whole(`${m}.when.platedBelow`, rule.when.platedBelow, 1, Infinity);
    });
    // its picks: real techniques, weights over 0, set picks for rounds it has
    const { picks } = behavior;
    for (const id of picks.pool ?? []) if (!content.enemyTechniques[id]) fail(`${where}.behavior.picks.pool`, `no technique "${id}" in ENEMY_TECHNIQUES`);
    for (const [id, weight] of Object.entries(picks.weights ?? {})) {
      if (!content.enemyTechniques[id]) fail(`${where}.behavior.picks.weights`, `no technique "${id}" in ENEMY_TECHNIQUES`);
      positive(`${where}.behavior.picks.weights.${id}`, weight);
    }
    for (const [round, set] of Object.entries(picks.rounds ?? {})) {
      const n = Number(round);
      const r = `${where}.behavior.picks.rounds.${round}`;
      if (!(Number.isInteger(n) && n >= 2 && n <= enemy.rounds)) fail(r, `picks come before rounds 2 to ${enemy.rounds}`);
      if (!set.add && !set.drop) fail(r, 'adds nothing and drops nothing');
      for (const id of [set.add, set.drop]) if (id && !content.enemyTechniques[id]) fail(r, `no technique "${id}" in ENEMY_TECHNIQUES`);
    }
    if (!(Number.isInteger(enemy.rounds) && enemy.rounds >= 1)) fail(`${where}.rounds`, `must be a whole number, at least 1 (is ${enemy.rounds})`);
    roundStory(`${where}.story`, enemy.story, enemy.rounds);
    if (enemy.pose !== undefined && !images.has(`stills/${enemy.pose}`)) fail(`${where}.pose`, `no still "stills/${enemy.pose}" in src/assets/images`);

    // its opening: at least one technique, every one real
    if (enemy.techniques.length === 0) fail(`${where}.techniques`, 'needs at least one technique');
    for (const id of enemy.techniques) if (!content.enemyTechniques[id]) fail(`${where}.techniques`, `no technique "${id}" in ENEMY_TECHNIQUES`);
  }

  // every enemy technique
  for (const [id, technique] of Object.entries(content.enemyTechniques)) {
    const t = `ENEMY_TECHNIQUES.${id}`;
    if (!technique.icon) fail(`${t}.icon`, 'needs an icon');
    if (!technique.description.trim()) fail(`${t}.description`, "needs a description: the enemy's list shows it");
    for (const id of technique.counters ?? []) if (!content.techniques[id] && !content.basics[id] && !content.passives[id]) fail(`${t}.counters`, `no technique or passive "${id}" of the player's`);
    effectModule(technique.effect).check(technique.effect, t, checks);
  }

  return problems;
}
