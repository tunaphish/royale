import * as battle from '../../data/battle';
import type { ActionDef, ActionId, EnemyDef, ZoneDef } from '../../data/battle';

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
  playerHealth: number;
  atb: typeof battle.ATB;
  idleSpeed: number;
  guardBreakMs: number;
  actions: Record<ActionId, ActionDef>;
  actionOrder: ActionId[];
  zones: ZoneDef[];
  enemies: Record<string, EnemyDef>;
  juice: Record<string, Juice>;
  /** One-off sound keys the battle plays, by name. */
  sounds: Record<string, string>;
}

/** The battle data as it is. */
export const BATTLE_CONTENT: BattleContent = {
  playerHealth: battle.PLAYER_HEALTH,
  atb: battle.ATB,
  idleSpeed: battle.IDLE_SPEED,
  guardBreakMs: battle.GUARD_BREAK_MS,
  actions: battle.ACTIONS,
  actionOrder: battle.ACTION_ORDER,
  zones: battle.ZONES,
  enemies: battle.ENEMIES,
  juice: {
    'STRIKE_JUICE.hit': battle.STRIKE_JUICE.hit,
    'STRIKE_JUICE.crit': battle.STRIKE_JUICE.crit,
    'HURT_JUICE.hurt': battle.HURT_JUICE.hurt,
    'HURT_JUICE.blocked': battle.HURT_JUICE.blocked,
    'DEFEND_JUICE.evade': battle.DEFEND_JUICE.evade,
    'DEFEND_JUICE.parry': battle.DEFEND_JUICE.parry,
  },
  sounds: { MISS_SOUND: battle.MISS_SOUND, SHORT_SOUND: battle.SHORT_SOUND },
};

/** Shortest distance between two ring angles, in degrees (0 to 180). */
const angleBetween = (a: number, b: number): number => Math.abs((((a - b) % 360) + 540) % 360 - 180);

/**
 * Checks what TypeScript can't in `data/battle.ts`: FX, sounds, music and art
 * exist, numbers are in range, zones don't overlap. Boot calls it, so bad
 * battle data fails at startup instead of halfway through a fight. Returns the
 * problems, one line each.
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

  positive('PLAYER_HEALTH', content.playerHealth);
  const { atb } = content;
  if (!(Number.isInteger(atb.bars) && atb.bars >= 1)) fail('ATB.bars', `must be a whole number, at least 1 (is ${atb.bars})`);
  if (!(atb.start >= 0 && atb.start <= atb.bars)) fail('ATB.start', `must be 0 to bars (is ${atb.start})`);
  positive('ATB.secondsPerBar', atb.secondsPerBar);
  notNegative('ATB.pauseMs', atb.pauseMs);
  if (!(atb.debtDamage >= 1)) fail('ATB.debtDamage', `must be at least 1 (is ${atb.debtDamage})`);
  positive('IDLE_SPEED', content.idleSpeed);
  notNegative('GUARD_BREAK_MS', content.guardBreakMs);

  // actions
  for (const [id, action] of Object.entries(content.actions)) {
    const where = `ACTIONS.${id}`;
    if (action.kind !== id) fail(where, `kind is "${action.kind}"; each action's kind should match its ID`);
    positive(`${where}.speed`, action.speed);
    if (action.kind === 'block') {
      positive(`${where}.costPerSecond`, action.costPerSecond);
      notNegative(`${where}.reduction`, action.reduction);
      continue;
    }
    notNegative(`${where}.cost`, action.cost);
    if (action.cost > atb.bars) fail(`${where}.cost`, `${action.cost} is more than ATB.bars, so it always ends in debt`);
    if (action.kind === 'strike') {
      notNegative(`${where}.damage`, action.damage);
      notNegative(`${where}.critDamage`, action.critDamage);
    }
    if (action.kind === 'parry' && !(action.reflect >= 0 && action.reflect <= 1)) {
      fail(`${where}.reflect`, `must be 0 to 1 (is ${action.reflect})`);
    }
  }
  const ids = Object.keys(content.actions);
  const order = content.actionOrder;
  if (new Set(order).size !== order.length) fail('ACTION_ORDER', 'lists an action twice');
  for (const id of ids) if (!order.includes(id as ActionId)) fail('ACTION_ORDER', `is missing "${id}"`);

  // zones
  if (content.zones.length === 0) fail('ZONES', 'needs at least one zone');
  content.zones.forEach((zone, i) => {
    const where = `ZONES "${zone.name}"`;
    if (!(zone.angle >= 0 && zone.angle < 360)) fail(`${where}.angle`, `must be 0 to under 360 (is ${zone.angle})`);
    positive(`${where}.width`, zone.width);
    positive(`${where}.critWidth`, zone.critWidth);
    if (zone.critWidth > zone.width) fail(`${where}.critWidth`, `${zone.critWidth} is wider than its width ${zone.width}`);
    for (const other of content.zones.slice(i + 1)) {
      if (other.name === zone.name) fail(where, 'two zones have this name');
      if (angleBetween(zone.angle, other.angle) < (zone.width + other.width) / 2) fail(where, `overlaps "${other.name}"`);
    }
  });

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
    for (const attack of enemy.attacks) {
      const at = `${where} "${attack.name}"`;
      if (attack.hits.length === 0) fail(at, 'needs at least one hit');
      attack.hits.forEach((hit, i) => {
        const h = `${at} hit ${i + 1}`;
        if (!(hit.width > 0 && hit.width < 360)) fail(`${h}.width`, `must be over 0 and under 360 (is ${hit.width})`);
        positive(`${h}.windupMs`, hit.windupMs);
        notNegative(`${h}.damage`, hit.damage);
      });
    }
  }

  return problems;
}
