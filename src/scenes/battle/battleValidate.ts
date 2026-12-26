import * as battle from '../../data/battle';
import * as enemies from '../../data/enemies';
import * as look from '../../data/battleLook';
import type { ActionDef, BlowDef, EnemyAttackDef, EnemyDef, EnemyTechniqueDef, InjuryDef, Loadout, PlayerTuning, StanceDef, ZoneDef } from '../../model/battle/types';
import { ACTIVE_EFFECTS, effectModule, type Checks } from '../../model/battle/effects';
import { honed } from '../../model/battle/effects/hone';
import { evadeWindows } from '../../model/battle/reach';
import { SLOT_COUNT, STANCE_COUNT } from '../../model/battle/types';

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
  /** The player's actions, by ID. */
  actions: Record<string, ActionDef>;
  /** The named stances, by ID. */
  stances: Record<string, StanceDef>;
  /** The injuries, by ID. */
  injuries: Record<string, InjuryDef>;
  /** The loadouts the data starts fights on. */
  loadouts: Record<string, Loadout>;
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
  actions: battle.ACTIONS,
  stances: battle.STANCES,
  injuries: battle.INJURIES,
  loadouts: { OPENING_LOADOUT: battle.OPENING_LOADOUT, TEST_LOADOUT: battle.TEST_LOADOUT },
  enemyTechniques: enemies.ENEMY_TECHNIQUES,
  enemies: enemies.ENEMIES,
  dressedStory: enemies.DRESSED_ROUND_STORY,
  juice: {
    ...Object.fromEntries(Object.entries(look.STRIKE_JUICE).map(([k, v]) => [`STRIKE_JUICE.${k}`, v])),
    ...Object.fromEntries(Object.entries(look.HURT_JUICE).map(([k, v]) => [`HURT_JUICE.${k}`, v])),
    ...Object.fromEntries(Object.entries(look.DEFEND_JUICE).map(([k, v]) => [`DEFEND_JUICE.${k}`, v])),
    CAST_JUICE: look.CAST_JUICE,
    HEAL_JUICE: look.HEAL_JUICE,
    STAGGER_JUICE: look.STAGGER_JUICE,
  },
  hitStop: battle.HIT_STOP_MS,
  sounds: Object.fromEntries(Object.entries(look.SOUNDS).map(([k, v]) => [`SOUNDS.${k}`, v])),
};

/**
 * Checks what TypeScript can't in `data/battle.ts`: FX, sounds, music and art
 * exist, numbers (actions, ATB, thresholds, Stagger too) are in range, zones fit the ring, loadouts name
 * real techniques, strings name real actives. Boot calls it, so bad battle data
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
  // the player
  const { player } = content;
  positive('PLAYER.health', player.health);
  positive('PLAYER.indicatorSpeed', player.indicatorSpeed);
  notNegative('PLAYER.attackCritWidth', player.attackCritWidth);
  if (!(Number.isInteger(player.atb.bars) && player.atb.bars >= 1)) fail('PLAYER.atb.bars', `must be a whole number, at least 1 (is ${player.atb.bars})`);
  positive('PLAYER.atb.refillMs', player.atb.refillMs);
  positive('PLAYER.atb.inactiveRate', player.atb.inactiveRate);
  if (!(player.atb.opening >= 0 && player.atb.opening <= player.atb.bars)) fail('PLAYER.atb.opening', `must be 0 to the whole bar ${player.atb.bars} (is ${player.atb.opening})`);
  positive('PLAYER.exhaustedTakes', player.exhaustedTakes);
  notNegative('PLAYER.block.reduction', player.block.reduction);
  positive('PLAYER.castThreshold', player.castThreshold);
  for (const [id, stance] of Object.entries(content.stances)) {
    if (!stance.description.trim()) fail(`STANCES.${id}.description`, 'needs a description: the card and the menu show it');
    for (const key of ['evadeCost', 'magicSpeed', 'staggerTakes', 'counter', 'critEvadeAtb', 'deals', 'takes', 'holdingTakes'] as const) {
      const value = stance[key];
      if (value !== undefined) positive(`STANCES.${id}.${key}`, value);
    }
    if (stance.blockDrain !== undefined) positive(`STANCES.${id}.blockDrain`, stance.blockDrain);
    if (stance.debt !== undefined) positive(`STANCES.${id}.debt`, stance.debt);
    if (stance.streak) {
      positive(`STANCES.${id}.streak.each`, stance.streak.each);
      positive(`STANCES.${id}.streak.most`, stance.streak.most);
    }
    if (stance.offBalance) {
      positive(`STANCES.${id}.offBalance.from`, stance.offBalance.from);
      positive(`STANCES.${id}.offBalance.ms`, stance.offBalance.ms);
    }
  }
  for (const [id, injury] of Object.entries(content.injuries)) {
    if (!injury.description.trim()) fail(`INJURIES.${id}.description`, 'needs a description: the card and the menu show it');
    for (const key of ['takes', 'deals', 'refill', 'block', 'channel', 'indicator'] as const) {
      const value = injury[key];
      if (value !== undefined) positive(`INJURIES.${id}.${key}`, value);
    }
  }
  positive('STAGGER.ms', battle.STAGGER.ms);
  positive('STAGGER.takes', battle.STAGGER.takes);
  zones('ZONES', content.zones);
  if (content.zones.length === 0) fail('ZONES', 'needs at least one: there would be nothing to hit');

  /** A blow's damage: none negative. */
  const blow = (where: string, def: BlowDef) => {
    notNegative(`${where}.damage`, def.damage);
    notNegative(`${where}.critDamage`, def.critDamage);
    if (def.castDamage !== undefined) positive(`${where}.castDamage`, def.castDamage);
    if (def.castBonus !== undefined) positive(`${where}.castBonus`, def.castBonus);
    if (def.quickens !== undefined) positive(`${where}.quickens`, def.quickens);
  };
  /** An action: its costs in whole bars, and what it does in range. */
  const action = (where: string, def: ActionDef) => {
    if (!def.description.trim()) fail(`${where}.description`, 'needs a description: the loadout shows it');
    // whole bars, never under 1; 0 only for a hold that drains (Block, Sprint), paid as it's held
    const drains = (def.atbPerSecond ?? 0) > 0;
    if (!Number.isInteger(def.atb) || def.atb < (drains ? 0 : 1)) fail(`${where}.atb`, `must be whole bars, at least 1 (0 only for a hold that drains) (is ${def.atb})`);
    if (def.atb > player.atb.bars) fail(`${where}.atb`, `${def.atb} is more than the whole bar (${player.atb.bars})`);
    const { use } = def;
    if (def.atbPerSecond !== undefined) {
      positive(`${where}.atbPerSecond`, def.atbPerSecond);
      if (use.kind !== 'hold') fail(`${where}.atbPerSecond`, 'drains while held, but it has no hold');
    }
    switch (use.kind) {
      case 'tap':
        if (use.tap.kind === 'blow') blow(`${where}.use.tap.blow`, use.tap.blow);
        else if (use.tap.kind === 'retort') {
          positive(`${where}.use.tap.times`, use.tap.times);
          notNegative(`${where}.use.tap.weak`, use.tap.weak);
          notNegative(`${where}.use.tap.critBonus`, use.tap.critBonus);
        } else if (use.tap.kind === 'flicker') {
          blow(`${where}.use.tap.blow`, use.tap.blow);
          positive(`${where}.use.tap.indicatorSpeed`, use.tap.indicatorSpeed);
        } else if (use.tap.kind === 'burnout') blow(`${where}.use.tap`, use.tap);
        else if (use.tap.kind === 'cadence') {
          if (use.tap.damage.length < 2) fail(`${where}.use.tap.damage`, 'needs at least two blows, or there is nothing to build');
          use.tap.damage.forEach((damage, i) => notNegative(`${where}.use.tap.damage[${i}]`, damage));
          notNegative(`${where}.use.tap.critBonus`, use.tap.critBonus);
        } else {
          if (use.tap.refund !== undefined) notNegative(`${where}.use.tap.refund`, use.tap.refund);
          if (use.tap.weaves) {
            notNegative(`${where}.use.tap.weaves.damage`, use.tap.weaves.damage);
            positive(`${where}.use.tap.weaves.indicatorSpeed`, use.tap.weaves.indicatorSpeed);
          }
          if (use.tap.opens !== undefined) positive(`${where}.use.tap.opens`, use.tap.opens);
        }
        return;
      case 'hold':
        if (use.hold.kind === 'charge') {
          const charge = use.hold;
          positive(`${where}.use.hold.chargeMs`, charge.chargeMs);
          notNegative(`${where}.use.hold.damage`, charge.damage);
          if (charge.maxDamage < charge.damage) fail(`${where}.use.hold.maxDamage`, `${charge.maxDamage} is less than damage ${charge.damage}`);
          notNegative(`${where}.use.hold.critBonus`, charge.critBonus);
          positive(`${where}.use.hold.maxIndicatorSpeed`, charge.maxIndicatorSpeed);
        }
        if (use.hold.kind === 'cleave') {
          blow(`${where}.use.hold`, use.hold);
          notNegative(`${where}.use.hold.weak`, use.hold.weak);
          if (!(def.atbPerSecond! > 0)) fail(`${where}.atbPerSecond`, 'Cleave needs a drain, or it holds forever');
        }
        if (use.hold.kind === 'cut') {
          notNegative(`${where}.use.hold.damage`, use.hold.damage);
          positive(`${where}.use.hold.slack`, use.hold.slack);
        }
        if (use.hold.kind === 'sprint') {
          positive(`${where}.use.hold.indicatorSpeed`, use.hold.indicatorSpeed);
          if (use.hold.evadeAtb !== undefined) positive(`${where}.use.hold.evadeAtb`, use.hold.evadeAtb);
          if (!(def.atbPerSecond! > 0)) fail(`${where}.atbPerSecond`, 'a sprint needs a drain, or it runs forever');
        }
        if (use.hold.kind === 'block' && use.hold.reduction !== undefined) notNegative(`${where}.use.hold.reduction`, use.hold.reduction);
        if (use.hold.kind === 'block' && use.hold.gives !== undefined) positive(`${where}.use.hold.gives`, use.hold.gives);
        if (use.hold.kind === 'block' && !(def.atbPerSecond! > 0)) fail(`${where}.atbPerSecond`, 'Block needs a drain, or it holds forever');
        if (use.hold.kind === 'grit' && !(def.atbPerSecond! > 0)) fail(`${where}.atbPerSecond`, 'Grit needs a drain, or it holds forever');
        return;
      case 'ready':
        blow(`${where}.use.blow`, use.blow);
        positive(`${where}.use.indicatorSpeed`, use.indicatorSpeed);
        return;
      case 'magic':
        positive(`${where}.use.channelMs`, use.channelMs);
        notNegative(`${where}.use.damage`, use.damage);
        if (use.blockMs !== undefined) positive(`${where}.use.blockMs`, use.blockMs);
        if (use.shots !== undefined && !(Number.isInteger(use.shots) && use.shots >= 1)) fail(`${where}.use.shots`, `must be a whole number, at least 1 (is ${use.shots})`);
        if (use.kindles !== undefined) positive(`${where}.use.kindles`, use.kindles);
        if (use.nextAttack !== undefined) positive(`${where}.use.nextAttack`, use.nextAttack);
        if (use.staggerMs !== undefined) positive(`${where}.use.staggerMs`, use.staggerMs);
        if (use.threshold !== undefined) positive(`${where}.use.threshold`, use.threshold);
        return;
      case 'technique':
        positive(`${where}.use.channelMs`, use.channelMs);
        if ('multiplier' in use.effect) positive(`${where}.use.effect.multiplier`, use.effect.multiplier);
        if ('damage' in use.effect) positive(`${where}.use.effect.damage`, use.effect.damage);
        if (use.effect.kind === 'soft-spot') {
          positive(`${where}.use.effect.each`, use.effect.each);
          positive(`${where}.use.effect.most`, use.effect.most);
        }
        if (use.effect.kind === 'poison') positive(`${where}.use.effect.everyMs`, use.effect.everyMs);
        if (use.threshold !== undefined) positive(`${where}.use.threshold`, use.threshold);
        return;
    }
  };
  for (const [id, def] of Object.entries(content.actions)) action(`ACTIONS.${id}`, def);
  // the loadouts: three stances of four slots, real actions
  for (const [name, loadout] of Object.entries(content.loadouts)) {
    if (loadout.stances.length !== STANCE_COUNT) fail(`${name}.stances`, `needs ${STANCE_COUNT} stances (has ${loadout.stances.length})`);
    loadout.stances.forEach((slots, stance) => {
      if (slots.length !== SLOT_COUNT) fail(`${name}.stances[${stance}]`, `needs ${SLOT_COUNT} slots, null for an empty one (has ${slots.length})`);
      slots.forEach((id, slot) => {
        if (id !== null && !content.actions[id]) fail(`${name}.stances[${stance}][${slot}]`, `no action "${id}" in ACTIONS`);
      });
    });
  }

  // juice
  for (const [name, juice] of Object.entries(content.juice)) {
    if (juice.fx && !fx.has(juice.fx)) fail(`${name}.fx`, `no FX "${juice.fx}" in data/fx.ts`);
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
      const loops = (hit.windupMs * player.indicatorSpeed) / 360000;
      if ((hit.cast ?? def.cast) && loops < battle.CAST_LOOPS) fail(`${h}.windupMs`, `a cast takes at least ${battle.CAST_LOOPS} turns of the indicator to land (${hit.windupMs} is ${loops.toFixed(1)})`);
      if (hit.showsMs !== undefined) positive(`${h}.showsMs`, hit.showsMs);
      notNegative(`${h}.damage`, hit.damage);
    });
    if (def.superArmor !== undefined && !(def.superArmor >= 0 && def.superArmor <= 1)) fail(`${where}.superArmor`, `must be 0 to 1 (is ${def.superArmor})`);
    if (def.dazeMs !== undefined) notNegative(`${where}.dazeMs`, def.dazeMs);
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
      if (hit.threshold !== undefined) positive(`${where} hit ${i + 1}.threshold`, hit.threshold);
    }
  };
  /**
   * Every attack an enemy can make, aimed at the indicator, can be evaded
   * (or struck, a cast): honed by every hone it can have, the indicator at
   * its own speed gets into each hit's arc before it lands.
   */
  const reachable = (where: string, enemy: EnemyDef) => {
    const ids = [...enemy.techniques, ...Object.values(enemy.behavior.picks.rounds ?? {}).flatMap((set) => [...(set.add ? [set.add] : []), ...(set.also ?? [])])];
    const defs = ids.flatMap((id) => (content.enemyTechniques[id] ? [content.enemyTechniques[id]] : []));
    const attacks = [
      // once each: the same attack is in several strings
      ...new Set(enemy.behavior.strings.flatMap(({ moves }) => moves.flatMap((move) => ('use' in move ? [] : [move])))),
      ...defs.flatMap((def) => (def.effect.kind === 'attack' ? [def.effect.attack] : [])),
    ];
    for (const plain of attacks) {
      if ((plain.aim ?? enemy.behavior.aim ?? 'random') !== 'indicator') continue;
      const forms = [plain, ...defs.flatMap((def) => (def.effect.kind === 'hone' && def.effect.attacks[plain.name] ? [honed(def.effect, plain)] : []))];
      for (const form of forms) if (form !== plain && plain.hits.length > 0) attack(`${where} "${form.name}", honed`, form);
      for (const attack of forms) {
        evadeWindows(attack, player.indicatorSpeed).forEach((window, i) => {
          if (window <= 0) fail(`${where} "${attack.name}" hit ${i + 1}`, `can't be reached in time: the indicator gets to it ${Math.round(-window)}ms after it lands`);
        });
      }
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
    // its cadence: gaps and rests
    const { pacing } = behavior;
    range(`${where}.behavior.pacing.gapMs`, pacing.gapMs);
    range(`${where}.behavior.pacing.restMs`, pacing.restMs);
    // its strings: each with moves, plain attacks or real actives (or active kinds), whole counts, shares 0 to 1; and one
    // it can always do, so it's never without
    const kept = enemy.techniques.filter((id) => !Object.values(behavior.picks.rounds ?? {}).some((set) => set.drop === id));
    const always = behavior.strings.some(({ moves, when, waits, apart }) => !when && !waits && !apart && moves.every((move) => !('use' in move) || kept.includes(move.use)));
    if (!always) fail(`${where}.behavior.strings`, 'needs at least one it can always do: no condition, only plain attacks and techniques it always has');
    // the same attack is in several strings: checked once
    const checked = new Set<EnemyAttackDef>();
    behavior.strings.forEach((string, i) => {
      const m = `${where}.behavior.strings[${i}]`;
      if (string.moves.length === 0) fail(`${m}.moves`, 'needs at least one move');
      string.moves.forEach((move, n) => {
        if (!('use' in move)) {
          if (!checked.has(move)) attack(`${m} "${move.name}"`, move);
          checked.add(move);
        } else if (!content.enemyTechniques[move.use] && !(ACTIVE_EFFECTS as readonly string[]).includes(move.use)) {
          fail(`${m}.moves[${n}].use`, `"${move.use}" is neither a technique in ENEMY_TECHNIQUES nor an active kind (${ACTIVE_EFFECTS.join(', ')})`);
        }
      });
      if (string.waits !== undefined) checks.whole(`${m}.waits`, string.waits, 1, Infinity);
      if (string.apart !== undefined) checks.whole(`${m}.apart`, string.apart, 1, Infinity);
      if (string.weight !== undefined) positive(`${m}.weight`, string.weight);
      for (const key of ['hpBelow', 'hpAbove', 'playerHpBelow'] as const) {
        const share = string.when?.[key];
        if (share !== undefined && !(share >= 0 && share <= 1)) fail(`${m}.when.${key}`, `must be 0 to 1 (is ${share})`);
      }
      if (string.when?.platedBelow !== undefined) checks.whole(`${m}.when.platedBelow`, string.when.platedBelow, 1, Infinity);
    });
    reachable(where, enemy);
    if (enemy.staggerMs !== undefined) positive(`${where}.staggerMs`, enemy.staggerMs);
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
      if (!set.add && !set.drop && !set.also?.length) fail(r, 'adds nothing and drops nothing');
      for (const id of [set.add, set.drop, ...(set.also ?? [])]) if (id && !content.enemyTechniques[id]) fail(r, `no technique "${id}" in ENEMY_TECHNIQUES`);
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
    effectModule(technique.effect).check(technique.effect, t, checks);
  }

  return problems;
}
