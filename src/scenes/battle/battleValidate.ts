import * as battle from '../../data/battle';
import * as look from '../../data/battleLook';
import type { ActionDef, EnemyAttackDef, EnemyDef, LimbDef, LimbId, PlayerTuning, TechniqueDef } from '../../model/battle/types';
import { LIMB_ORDER } from '../../model/battle/types';
import { angleBetween } from '../../model/battle/ring';

/** What battle data can point at, by key. */
export interface BattleAssets {
  fx: string[];
  sounds: string[];
  music: string[];
  /** Image keys, as `images/` paths: `characters/thief`, `backgrounds/forest`. */
  images: string[];
}

type Juice = look.Juice;

/** Everything in `data/battle.ts` that can be wrong in ways TypeScript doesn't catch. */
export interface BattleContent {
  player: PlayerTuning;
  limbs: Record<LimbId, LimbDef>;
  techniques: TechniqueDef[];
  /** Out of the loadout, kept to swap back in. */
  stored: TechniqueDef[];
  enemies: Record<string, EnemyDef>;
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
  stored: battle.STORED_TECHNIQUES,
  enemies: battle.ENEMIES,
  juice: {
    ...Object.fromEntries(Object.entries(look.STRIKE_JUICE).map(([k, v]) => [`STRIKE_JUICE.${k}`, v])),
    ...Object.fromEntries(Object.entries(look.HURT_JUICE).map(([k, v]) => [`HURT_JUICE.${k}`, v])),
    ...Object.fromEntries(Object.entries(look.DEFEND_JUICE).map(([k, v]) => [`DEFEND_JUICE.${k}`, v])),
    SHATTER_JUICE: look.SHATTER_JUICE,
    CAST_JUICE: look.CAST_JUICE,
  },
  hitStop: battle.HIT_STOP_MS,
  sounds: Object.fromEntries(Object.entries(look.SOUNDS).map(([k, v]) => [`SOUNDS.${k}`, v])),
};

/**
 * Checks what TypeScript can't in `data/battle.ts`: FX, sounds, music and art
 * exist, numbers are in range, limbs don't overlap, techniques sit on their
 * own limb, enemy scripts name real limbs. Boot calls it, so bad battle data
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
    if (def.hold?.kind === 'guard') notNegative(`${where}.hold.cost`, def.hold.cost);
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
  const { stamina, skill, shatter } = player;
  positive('PLAYER.stamina.max', stamina.max);
  if (!(stamina.start >= 0 && stamina.start <= stamina.max)) fail('PLAYER.stamina.start', `must be 0 to max (is ${stamina.start})`);
  positive('PLAYER.stamina.tapCost', stamina.tapCost);
  if (stamina.tapCost > stamina.max) fail('PLAYER.stamina.tapCost', `${stamina.tapCost} is more than max ${stamina.max}, so the player can never tap`);
  positive('PLAYER.stamina.regenPerSecond', stamina.regenPerSecond);
  notNegative('PLAYER.stamina.pauseMs', stamina.pauseMs);
  notNegative('PLAYER.stamina.perDamage', stamina.perDamage);
  if (!(stamina.exhaustedDamage >= 1)) fail('PLAYER.stamina.exhaustedDamage', `must be at least 1 (is ${stamina.exhaustedDamage})`);
  positive('PLAYER.skill.fillMs', skill.fillMs);
  for (const [key, value] of Object.entries(skill.bonus)) notNegative(`PLAYER.skill.bonus.${key}`, value);
  notNegative('PLAYER.skill.guardDrain.perSecond', skill.guardDrain.perSecond);
  notNegative('PLAYER.skill.guardDrain.perBlow', skill.guardDrain.perBlow);
  notNegative('PLAYER.attackCritWidth', player.attackCritWidth);
  positive('PLAYER.shatter.holdMs', shatter.holdMs);
  if (!(shatter.holdMs > player.holdMs)) fail('PLAYER.shatter.holdMs', `must be longer than holdMs (${player.holdMs}), or tapping a technique would shatter it`);
  notNegative('PLAYER.shatter.heal', shatter.heal);
  action('PLAYER.action', player.action);
  if (!player.action.tap || !player.action.hold) fail('PLAYER.action', 'the base action needs both a tap and a hold');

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

  // the player's techniques: the loadout, one per quadrant, and the stored ones, checked just the same
  const technique = (list: string, def: TechniqueDef) => {
    const where = `${list} "${def.name}"`;
    limb(`${where}.limb`, def.limb);
    notNegative(`${where}.cost`, def.cost);
    action(where, def);
    const { uses } = def;
    if (uses.kind === 'taps' && !(Number.isInteger(uses.count) && uses.count >= 1)) fail(`${where}.uses.count`, `must be a whole number, at least 1 (is ${uses.count})`);
    if (uses.kind === 'zone') {
      positive(`${where}.uses.indicatorSpeed`, uses.indicatorSpeed);
      if (def.tap?.kind !== 'blow') fail(`${where}.uses`, 'a zone needs a blow to tap');
    }
    if (uses.kind !== 'once' && !def.tap) fail(`${where}.uses`, `"${uses.kind}" counts taps, but it has no tap`);
  };
  const loadout = new Set<string>();
  for (const def of content.techniques) {
    technique('TECHNIQUES', def);
    if (loadout.has(def.limb)) fail(`TECHNIQUES "${def.name}".limb`, `"${def.limb}" already has a technique; one per quadrant`);
    loadout.add(def.limb);
  }
  const names = new Set(content.techniques.map((def) => def.name));
  for (const def of content.stored) {
    technique('STORED_TECHNIQUES', def);
    if (names.has(def.name)) fail(`STORED_TECHNIQUES "${def.name}"`, 'is in TECHNIQUES too');
  }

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
  };
  for (const [id, enemy] of Object.entries(content.enemies)) {
    const where = `ENEMIES.${id}`;
    if (!images.has(`characters/${enemy.character}`)) fail(`${where}.character`, `no art "characters/${enemy.character}" in src/assets/images`);
    if (!images.has(`backgrounds/${enemy.background}`)) fail(`${where}.background`, `no image "backgrounds/${enemy.background}" in src/assets/images`);
    if (!music.has(enemy.music)) fail(`${where}.music`, `no song "${enemy.music}" in src/assets/audio/music`);
    positive(`${where}.health`, enemy.health);
    notNegative(`${where}.announceMs`, enemy.announceMs);
    range(`${where}.openingMs`, enemy.openingMs);
    range(`${where}.rounds.gapMs`, enemy.rounds.gapMs);
    range(`${where}.rounds.restMs`, enemy.rounds.restMs);
    const [fewest, most] = enemy.rounds.actions;
    if (!(Number.isInteger(fewest) && Number.isInteger(most) && fewest >= 1 && fewest <= most)) {
      fail(`${where}.rounds.actions`, `must be whole numbers, at least 1, min no more than max (is [${fewest}, ${most}])`);
    }
    if (enemy.attacks.length === 0) fail(`${where}.attacks`, 'needs at least one attack');
    for (const def of enemy.attacks) attack(`${where} "${def.name}"`, def);
    positive(`${where}.castMs`, enemy.castMs);
    positive(`${where}.techniqueMs`, enemy.techniqueMs);

    const staged = enemy.techniques.filter((t) => t.stage !== undefined).length;
    if (staged > 0 && staged < enemy.techniques.length) fail(`${where}.techniques`, 'give every technique a stage, or none');
    const used = new Set<string>();
    for (const technique of enemy.techniques) {
      const t = `${where} technique "${technique.name}"`;
      limb(`${t}.limb`, technique.limb);
      if (used.has(technique.limb)) fail(`${t}.limb`, `"${technique.limb}" already has a technique; one per limb`);
      used.add(technique.limb);
      if (technique.pose !== undefined && !images.has(`stills/${technique.pose}`)) fail(`${t}.pose`, `no still "stills/${technique.pose}" in src/assets/images`);
      if (!technique.icon) fail(`${t}.icon`, 'needs an icon');
      positive(`${t}.breakDamage`, technique.breakDamage);
      const effect = technique.effect;
      if (effect.kind === 'ward') {
        if (effect.limbs.length === 0) fail(`${t}.limbs`, 'wards no limbs');
        for (const warded of effect.limbs) {
          limb(`${t}.limbs`, warded);
          if (warded === technique.limb) fail(`${t}.limbs`, "wards its own limb, so it could never be broken");
        }
      }
      if (effect.kind === 'thorns') positive(`${t}.damagePerSecond`, effect.damagePerSecond);
      if (effect.kind === 'haste') positive(`${t}.multiplier`, effect.multiplier);
      if (effect.kind === 'armor') {
        positive(`${t}.reduction`, effect.reduction);
        if (!(Number.isInteger(effect.limbs) && effect.limbs >= 1 && effect.limbs <= LIMB_ORDER.length)) fail(`${t}.limbs`, `must be a whole number, 1 to ${LIMB_ORDER.length} (is ${effect.limbs})`);
      }
      if (effect.kind === 'stance') {
        positive(`${t}.durationMs`, effect.durationMs);
        notNegative(`${t}.cooldownMs`, effect.cooldownMs);
        if (!(effect.breakCharge >= 0 && effect.breakCharge <= 1)) fail(`${t}.breakCharge`, `must be 0 to 1 (is ${effect.breakCharge})`);
        attack(`${t} counter "${effect.counter.name}"`, effect.counter);
      }
      if (effect.kind === 'momentum') {
        if (!(effect.perStack > 0 && effect.perStack * effect.maxStacks < 1)) fail(`${t}.perStack`, `must be over 0, and perStack × maxStacks under 1 (is ${effect.perStack} × ${effect.maxStacks})`);
        if (!(Number.isInteger(effect.maxStacks) && effect.maxStacks >= 1)) fail(`${t}.maxStacks`, `must be a whole number, at least 1 (is ${effect.maxStacks})`);
      }
      if (effect.kind === 'attack') {
        attack(`${t} "${effect.attack.name}"`, effect.attack);
        notNegative(`${t}.cooldownMs`, effect.cooldownMs);
      }
    }
  }

  return problems;
}
