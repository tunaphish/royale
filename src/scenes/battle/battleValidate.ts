import * as battle from '../../data/battle';
import type { EnemyAttackDef, EnemyDef, LimbDef, LimbId, PlayerTuning, TechniqueDef } from '../../model/battle/types';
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

/** A juice entry: an FX and maybe a sound, a freeze-frame, maybe a shake. */
interface Juice {
  fx: string;
  sound?: string;
  hitStopMs: number;
  shakePx?: number;
  shakeMs?: number;
}

/** Everything in `data/battle.ts` that can be wrong in ways TypeScript doesn't catch. */
export interface BattleContent {
  player: PlayerTuning;
  limbs: Record<LimbId, LimbDef>;
  techniques: TechniqueDef[];
  /** Out of the loadout, kept to swap back in. */
  stored: TechniqueDef[];
  enemies: Record<string, EnemyDef>;
  juice: Record<string, Juice>;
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
    ...Object.fromEntries(Object.entries(battle.STRIKE_JUICE).map(([k, v]) => [`STRIKE_JUICE.${k}`, v])),
    ...Object.fromEntries(Object.entries(battle.HURT_JUICE).map(([k, v]) => [`HURT_JUICE.${k}`, v])),
    ...Object.fromEntries(Object.entries(battle.DEFEND_JUICE).map(([k, v]) => [`DEFEND_JUICE.${k}`, v])),
    SHATTER_JUICE: battle.SHATTER_JUICE,
    CAST_JUICE: battle.CAST_JUICE,
  },
  sounds: Object.fromEntries(Object.entries(battle.SOUNDS).map(([k, v]) => [`SOUNDS.${k}`, v])),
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

  // the player
  const { player } = content;
  positive('PLAYER.health', player.health);
  const { stamina } = player;
  positive('PLAYER.stamina.max', stamina.max);
  if (!(stamina.start >= 0 && stamina.start <= stamina.max)) fail('PLAYER.stamina.start', `must be 0 to max (is ${stamina.start})`);
  positive('PLAYER.stamina.tapCost', stamina.tapCost);
  if (stamina.tapCost > stamina.max) fail('PLAYER.stamina.tapCost', `${stamina.tapCost} is more than max ${stamina.max}, so the player can never tap`);
  positive('PLAYER.stamina.regenPerSecond', stamina.regenPerSecond);
  notNegative('PLAYER.stamina.pauseMs', stamina.pauseMs);
  const { unlock } = player;
  positive('PLAYER.unlock.unlockMs', unlock.unlockMs);
  for (const [key, value] of Object.entries(unlock.bonus)) notNegative(`PLAYER.unlock.bonus.${key}`, value);
  notNegative('PLAYER.unlock.blockDrain.perSecond', unlock.blockDrain.perSecond);
  notNegative('PLAYER.unlock.blockDrain.perBlow', unlock.blockDrain.perBlow);
  notNegative('PLAYER.clashFactor', player.clashFactor);
  notNegative('PLAYER.attackCritWidth', player.attackCritWidth);
  positive('PLAYER.unlock.shatterMs', unlock.shatterMs);
  if (!(unlock.shatterMs > player.holdMs)) fail('PLAYER.unlock.shatterMs', `must be longer than holdMs (${player.holdMs}), or tapping a technique would shatter it`);
  notNegative('PLAYER.shatterHeal', player.shatterHeal);
  notNegative('PLAYER.damage', player.damage);
  notNegative('PLAYER.critDamage', player.critDamage);
  notNegative('PLAYER.stamina.blockPerDamage', stamina.blockPerDamage);
  if (!(stamina.exhaustedDamage >= 1)) fail('PLAYER.stamina.exhaustedDamage', `must be at least 1 (is ${stamina.exhaustedDamage})`);
  positive('PLAYER.holdMs', player.holdMs);
  positive('PLAYER.indicatorSpeed', player.indicatorSpeed);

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
    if (def.indicatorSpeed !== undefined) positive(`${where}.indicatorSpeed`, def.indicatorSpeed);
    if (def.cost !== undefined) notNegative(`${where}.cost`, def.cost);
    const effect = def.effect;
    if (effect.kind === 'charge') {
      positive(`${where}.chargeMs`, effect.chargeMs);
      notNegative(`${where}.damage`, effect.damage);
      if (effect.maxDamage < effect.damage) fail(`${where}.maxDamage`, `${effect.maxDamage} is less than damage ${effect.damage}`);
      notNegative(`${where}.critBonus`, effect.critBonus);
      positive(`${where}.maxIndicatorSpeed`, effect.maxIndicatorSpeed);
    }
    if (effect.kind === 'flurry') {
      notNegative(`${where}.damage`, effect.damage);
      notNegative(`${where}.critDamage`, effect.critDamage);
      positive(`${where}.indicatorSpeed`, effect.indicatorSpeed);
    }
    if (effect.kind === 'sunder') {
      notNegative(`${where}.damage`, effect.damage);
      notNegative(`${where}.critDamage`, effect.critDamage);
      if (!(effect.breakMultiplier >= 1)) fail(`${where}.breakMultiplier`, `must be at least 1 (is ${effect.breakMultiplier})`);
    }
    if (effect.kind === 'deathblow') notNegative(`${where}.damage`, effect.damage);
    if (effect.kind === 'triple') {
      if (!(Number.isInteger(effect.taps) && effect.taps >= 1)) fail(`${where}.taps`, `must be a whole number, at least 1 (is ${effect.taps})`);
      notNegative(`${where}.damage`, effect.damage);
      notNegative(`${where}.critDamage`, effect.critDamage);
      notNegative(`${where}.clashFactor`, effect.clashFactor);
    }
    if (effect.kind === 'shield') notNegative(`${where}.perDamage`, effect.perDamage);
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
    notNegative(`${name}.hitStopMs`, juice.hitStopMs);
    if (juice.shakePx !== undefined) notNegative(`${name}.shakePx`, juice.shakePx);
    if (juice.shakeMs !== undefined) positive(`${name}.shakeMs`, juice.shakeMs);
  }
  for (const [name, key] of Object.entries(content.sounds)) sound(name, key);

  // enemies
  const attack = (where: string, def: EnemyAttackDef) => {
    if (def.hits.length === 0) fail(where, 'needs at least one hit');
    def.hits.forEach((hit, i) => {
      const h = `${where} hit ${i + 1}`;
      if (!(hit.width > 0 && hit.width < 360)) fail(`${h}.width`, `must be over 0 and under 360 (is ${hit.width})`);
      positive(`${h}.windupMs`, hit.windupMs);
      notNegative(`${h}.damage`, hit.damage);
    });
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
      if (effect.kind === 'attack') {
        attack(`${t} "${effect.attack.name}"`, effect.attack);
        notNegative(`${t}.cooldownMs`, effect.cooldownMs);
      }
    }
  }

  return problems;
}
