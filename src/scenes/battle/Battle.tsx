import * as Phaser from 'phaser';
import * as React from 'react';
import ReactOverlay from '../../plugins/ReactOverlay';
import type { FxSystem, SceneLight } from '../../fx/FxSystem';
import { Stage } from '../../stage/Stage';
import {
  ACTIONS,
  ATB,
  ATTACK_COLOR,
  ENEMIES,
  GUARD_BREAK_MS,
  DEFEND_JUICE,
  HURT_JUICE,
  IDLE_SPEED,
  MISS_SOUND,
  SHORT_SOUND,
  PLAYER_HEALTH,
  STRIKE_JUICE,
  ZONES,
  type ActionId,
  type EnemyAttackDef,
  type EnemyDef,
} from '../../data/battle';
import { angleBetween, critArc, damageTaken, refill, strikeAt } from '../../model/battle';
import { LETTER_MS } from '../story/StoryPlayer';
import { characterName } from '../../data/characters';
import { resolveVoice, Voicebox } from '../story/Voicebox';
import { BattleStore, type PopupKind } from './battleStore';
import { Ring, type RingHit } from './Ring';
import { BattleView } from './BattleView';

const sceneConfig: Phaser.Types.Scenes.SettingsConfig = {
  active: false,
  visible: false,
  key: 'Battle',
};

/**
 * What a fight starts with. Everything is optional: with nothing set it's the
 * prototype fight, played from the main menu or `?scene=Battle`. URL params
 * come as strings, so numbers and flags are read loosely.
 */
export type BattleData = {
  /** A key in `ENEMIES`. */
  enemy?: string;
  /** A character the enemy is dressed as: their name and art on its moves (royale students, for now). */
  dressAs?: string;
  /** The player's HP going in; full if left out. */
  hp?: number | string;
  /** `you`: the player ambushed them and starts with 2 bars. `them`: they attack from the first moment. */
  ambush?: 'you' | 'them';
  /** Shows a Flee button. */
  fleeable?: boolean | string;
  /** The scene to go back to when the fight ends, handed a `{ fight: FightOutcome }`. */
  returnTo?: string;
};

/** Bars the player starts with after ambushing the enemy. */
const AMBUSH_BARS = 2;

/** How long the screen fades in and out, like School's. */
const FADE_MS = 500;
/** Ring flash colors for a strike and a crit. */
const HIT_FLASH = 0xf7f6f2;
const CRIT_FLASH = 0xffd25e;
/** Ring flash colors for a blow that hurts and one that's blocked. */
const HURT_FLASH = 0xff2a3c;
const GUARD_FLASH = 0x4ea8de;
/** Ring flash colors for an evade and a parry. */
const EVADE_FLASH = 0x7fd38a;
const PARRY_FLASH = 0xf7f6f2;
/** How far inside the ring a strike's popup appears, in stage pixels. */
const POPUP_INSET = 30;
/** How long a popup stays over the stage. */
const POPUP_MS = 900;
/** Furthest a tap is judged from the last frame, either way (a stalled frame shouldn't move the judgement far). */
const MAX_TAP_OFFSET_MS = 100;
/** The share of `announceMs` an announcement's name types out in, at most: long names type faster. */
const ANNOUNCE_TYPING_SHARE = 0.6;
/** Where a hit's countdown box sits from the ring, in stage pixels: inside it, clear of the stage's edges and the announcement. */
const MARKER_BEYOND = -38;

/** One blow of the enemy's action on the ring. */
interface IncomingHit extends RingHit {
  /** Also its countdown box's ID. */
  id: number;
  damage: number;
  landsAt: number;
  landed: boolean;
}

const cssColor = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

const randomBetween = ([min, max]: [number, number]): number => min + Math.random() * (max - min);

/** A whole number from `min` to `max`, both included. */
const randomCount = ([min, max]: [number, number]): number => min + Math.floor(Math.random() * (max - min + 1));

/**
 * The ring battle prototype: 1v1 in real time. The ATB gauge refills
 * continuously; the player picks an action, paying its bars then (even into
 * debt), then fires it once with the activate button while the indicator
 * spins around the enemy. Strikes land on body zones; evade and parry only
 * count inside an incoming attack's arc; block is held.
 */
export class Battle extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  fx: FxSystem;
  /** Made once and reset each fight. */
  readonly store = new BattleStore();
  /** The view reports the stage's box to it. */
  stage: Stage;

  private ring: Ring;
  /** The enemy's shake after a strike, in wall-clock time so it runs through the hit-stop. */
  private shake = { at: 0, ms: 0, px: 0 };
  /** TEST: the light that follows the indicator. */
  private indicatorLight: SceneLight;
  private enemy: EnemyDef;
  /** Types the enemy's announcements in its voice. */
  private voicebox: Voicebox;

  /** `performance.now()` at the last frame, to judge taps between frames. */
  private frameWall = 0;
  /** `performance.now()` a hit-stop ends at: until then the battle holds still. */
  private hitStopUntil = 0;
  private indicator = 0;
  private lastSpentAt = -Infinity;
  private stunnedUntil = 0;
  private hits: IncomingHit[] = [];
  private nextAttackAt = 0;
  /** Actions left in the enemy's current round; a rest follows the last. */
  private actionsLeftInRound = 0;
  /** An announced action whose hits haven't appeared yet: when it started typing, how fast, and when its hits appear. */
  private announced: { attack: EnemyAttackDef; at: number; letterMs: number; hitsAt: number } | null = null;
  private nextId = 0;
  /** Counts fights, to remount the view on each (see `create`). */
  private fight = 0;
  private setup: BattleData = {};
  /** The last blow that hurt the player, for injuries in the royale. */
  private lastBlow = 0;

  constructor() {
    super(sceneConfig);
  }

  init(data: BattleData): void {
    const enemy = ENEMIES[data.enemy ?? 'thief'];
    if (!enemy) throw new Error(`[Battle] no enemy "${data.enemy}" in data/battle.ts`);
    this.enemy = data.dressAs ? { ...enemy, name: characterName(data.dressAs), character: data.dressAs } : enemy;
    this.setup = data;
  }

  /** The scene the fight goes back to, if it was started from one (the royale). */
  get returnTo(): string | undefined {
    return this.setup.returnTo;
  }

  /** Whether the player can run from this fight. */
  get fleeable(): boolean {
    const { fleeable } = this.setup;
    return fleeable === true || fleeable === 'true';
  }

  create(): void {
    this.stage = new Stage(this, this.fx);
    this.stage.setBackground(this.enemy.background);
    this.stage.setPortrait({ character: this.enemy.character });
    // TEST: dim, with a light that follows the indicator
    this.fx.setMood('dim', { fade: 0 });
    this.addIndicatorLight();
    this.ring = new Ring(this);
    this.cameras.main.fadeIn(FADE_MS);

    this.frameWall = performance.now();
    this.indicator = 0;
    this.lastSpentAt = -Infinity;
    this.stunnedUntil = 0;
    this.hits = [];
    this.announced = null;
    this.actionsLeftInRound = randomCount(this.enemy.rounds.actions);
    const { ambush } = this.setup;
    // ambushed: they come out attacking instead of sizing the player up
    this.nextAttackAt = ambush === 'them' ? 0 : randomBetween(this.enemy.openingMs);
    this.lastBlow = 0;

    this.store.reset();
    const hp = Number(this.setup.hp);
    this.store.setPlayerHealth(Number.isFinite(hp) && hp > 0 ? Math.min(hp, PLAYER_HEALTH) : PLAYER_HEALTH, PLAYER_HEALTH);
    this.store.setEnemy(this.enemy.name, this.enemy.health, this.enemy.health);
    this.store.setAtb(ambush === 'you' ? Math.min(AMBUSH_BARS, ATB.bars) : ATB.start, ATB.bars);

    this.voicebox = new Voicebox(this);
    this.voicebox.voice = resolveVoice(this.enemy.character);

    // music and blips are the sounds made with sound.add, so they must go when the scene does
    const music = this.sound.add(this.enemy.music, { loop: true });
    music.play();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      music.stop();
      music.destroy();
      this.voicebox.destroy();
    });

    // a new key each fight: the overlay renders the same view for this same scene on a restart,
    // and without it React keeps the old view, which never hands the new Stage its box
    this.fight += 1;
    this.reactOverlay.create(<BattleView key={this.fight} battle={this} />, this);
  }

  /** TEST: a point light that rides the indicator around the ring. */
  private addIndicatorLight(): void {
    this.indicatorLight = this.fx.addLight({ x: 0, y: 0, color: '#ffe8c0', intensity: 1.6, radius: 360, height: 0.2 });
  }

  /** TEST: puts the indicator light on the indicator's tip. Run after the ring's layout. */
  private moveIndicatorLight(): void {
    const a = Phaser.Math.DegToRad(this.indicator - 90);
    this.indicatorLight.x = this.ring.x + Math.cos(a) * this.ring.radius;
    this.indicatorLight.y = this.ring.y + Math.sin(a) * this.ring.radius;
  }

  /**
   * Jolts the enemy's portrait side to side, fading out. The stage places the
   * portrait on its own update, which runs before this one, so this nudges it each frame.
   */
  private shakeEnemy(): void {
    const t = (this.frameWall - this.shake.at) / this.shake.ms;
    if (!(t >= 0 && t < 1)) return;
    const image = this.stage.characterImage(this.enemy.character);
    if (!image) return;
    const strength = this.shake.px * (1 - t);
    image.x += Phaser.Math.FloatBetween(-1, 1) * strength;
    image.y += Phaser.Math.FloatBetween(-0.4, 0.4) * strength;
  }

  /**
   * Battle time in ms, advanced by frame deltas, so it stops during hit-stops
   * and while the game is paused. Kept in the store, since the countdown boxes draw from it.
   */
  private get clock(): number {
    return this.store.clock;
  }

  update(_time: number, delta: number): void {
    this.frameWall = performance.now();
    this.ring.layout(this.stage.width, this.stage.height);
    this.moveIndicatorLight();
    this.shakeEnemy();
    if (this.store.result) {
      this.ring.draw(this.indicator, [], this.clock);
      return;
    }
    // hit-stop: everything holds for a beat when a strike lands
    if (this.frameWall < this.hitStopUntil) {
      this.ring.draw(this.indicator, this.hits, this.clock, this.store.blocking);
      return;
    }

    const seconds = delta / 1000;
    this.store.setClock(this.clock + delta);
    this.indicator = (this.indicator + this.speed() * seconds) % 360;

    if (this.store.stunned && this.clock >= this.stunnedUntil) this.store.setStunned(false);
    this.updateAtb(seconds);
    this.updateEnemy();
    this.landHits();

    this.ring.draw(this.indicator, this.hits, this.clock, this.store.blocking);
  }

  /**
   * Picks an action, paying its bars now (block is free to pick): with too few,
   * the gauge goes below zero. Picking another pays again; nothing is given
   * back. Picking the readied one again puts it down, also without a refund.
   * Nothing can be picked below zero.
   */
  ready(id: ActionId): void {
    if (this.store.result) return;
    if (this.store.inDebt) {
      this.tooTired();
      return;
    }
    this.stopBlocking();
    this.sound.play('choice-select');
    if (this.store.readied === id) {
      this.store.setReadied(null);
      return;
    }
    const action = ACTIONS[id];
    if (action.kind !== 'block') {
      this.pay(action.cost);
      if (this.store.inDebt) this.sound.play(SHORT_SOUND);
    }
    this.store.setReadied(id);
  }

  hover(): void {
    this.sound.play('choice-hover');
  }

  /** Whether the activate button does anything now: the readied action is paid for; block needs some ATB. */
  canActivate(): boolean {
    const { readied, stunned, result } = this.store;
    if (!readied || stunned || result) return false;
    return ACTIONS[readied].kind !== 'block' || this.store.atbShown > 0;
  }

  /** Whether the gauge covers an action without going below zero: its cost, or any at all for block. */
  canAfford(id: ActionId): boolean {
    const action = ACTIONS[id];
    // computeds that change rarely, so views that ask don't re-render every frame
    return action.kind === 'block' ? this.store.atbShown > 0 : this.store.atbWhole >= action.cost;
  }

  /**
   * The activate button was pressed. `timeStamp` is the pointer event's, to
   * judge where the indicator was. A tapped action fires once and is put down.
   */
  press(timeStamp: number): void {
    const { readied, stunned, result } = this.store;
    if (!readied || stunned || result) return;
    const action = ACTIONS[readied];
    if (action.kind === 'block') {
      if (!this.canActivate()) {
        this.tooTired();
        return;
      }
      this.store.setBlocking(true);
      this.sound.play('block');
      return;
    }

    // before putting it down: the indicator's speed depends on what's readied
    const angle = this.indicatorAt(timeStamp);
    this.store.setReadied(null);

    if (action.kind === 'strike') {
      const struck = strikeAt(angle, ZONES);
      if (!struck) {
        this.miss();
        return;
      }
      const { zone, crit } = struck;
      const damage = crit ? action.critDamage : action.damage;
      this.damageEnemy(damage);
      const arc = crit ? critArc(zone) : zone;
      this.landStrike(arc.angle, arc.width, crit, crit ? `CRIT ${damage}!` : `${damage}`);
      return;
    }

    // evade and parry: the soonest unanswered hit whose arc the indicator is in
    let target: IncomingHit | undefined;
    for (const hit of this.hits) {
      if (hit.landed || hit.avoided || angleBetween(angle, hit.angle) > hit.width / 2) continue;
      if (!target || hit.landsAt < target.landsAt) target = hit;
    }
    if (!target) {
      this.miss();
      return;
    }
    target.avoided = true;
    this.store.removeMarker(target.id);
    if (action.kind === 'parry') {
      const reflected = Math.round(target.damage * action.reflect);
      this.answer(target, 'parry', `PARRY ${reflected}`);
      this.damageEnemy(reflected);
      // a parry that lands pays for itself
      this.store.setAtb(Math.min(ATB.bars, this.store.atb + action.cost));
    } else {
      this.answer(target, 'evade', 'EVADE');
    }
  }

  /**
   * The juice of an evade or a parry (`DEFEND_JUICE`): the blow's arc flashes,
   * an FX where it would have landed, a freeze-frame, a sound, the word there.
   * A parry also shakes the enemy.
   */
  private answer(hit: IncomingHit, kind: 'evade' | 'parry', text: string): void {
    const juice = DEFEND_JUICE[kind];
    this.ring.flash(hit.angle, hit.width, kind === 'parry' ? PARRY_FLASH : EVADE_FLASH, this.clock);
    const at = this.ring.placeAt(hit.angle, 0);
    this.fx.play(juice.fx, { at: { stage: [at.x, at.y] } });
    this.hitStopUntil = Math.max(this.hitStopUntil, performance.now() + juice.hitStopMs);
    this.sound.play(juice.sound);
    this.popup(text, kind === 'parry' ? 'parry' : 'avoid', this.ring.placeAt(hit.angle, -POPUP_INSET));
    if (kind === 'parry') {
      const { shakePx, shakeMs } = DEFEND_JUICE.parry;
      this.shake.at = performance.now();
      this.shake.ms = shakeMs;
      this.shake.px = shakePx;
    }
  }

  /** Picked below zero ATB, or blocked with none: a sound, and the gauge and button shake. */
  private tooTired(): void {
    this.sound.play(SHORT_SOUND);
    this.store.short();
  }

  /** The activate button was let go (ends a block). */
  release(): void {
    this.stopBlocking();
  }

  /** Runs from the fight, if this one allows it. */
  flee(): void {
    if (!this.fleeable || this.store.result) return;
    this.sound.play('menu-exit');
    this.end('fled');
  }

  /** Fades out and goes back to the scene that started the fight, with how it went. */
  goBack(): void {
    const { returnTo } = this.setup;
    const { result } = this.store;
    if (!returnTo || !result || this.store.leaving) return;
    this.sound.play('choice-select');
    this.store.setLeaving(true);
    this.cameras.main.fadeOut(FADE_MS);
    const fight = { outcome: result, hp: this.store.playerHealth, lastBlow: this.lastBlow };
    this.time.delayedCall(FADE_MS, () => this.scene.start(returnTo, { fight }));
  }

  restart(): void {
    this.sound.play('choice-select');
    this.scene.restart();
  }

  /** Fades out, like School, then goes back to the main menu. */
  leave(): void {
    if (this.store.leaving) return;
    this.sound.play('choice-select');
    this.store.setLeaving(true);
    this.cameras.main.fadeOut(FADE_MS);
    this.time.delayedCall(FADE_MS, () => this.scene.start('MainMenu'));
  }

  private speed(): number {
    return this.store.readied ? ACTIONS[this.store.readied].speed : IDLE_SPEED;
  }

  /**
   * The juice of a strike that lands: the zone flashes, an FX bursts where it
   * hit (`STRIKE_JUICE`), the battle freezes for a beat, and the damage pops up there.
   */
  private landStrike(angle: number, width: number, crit: boolean, text: string): void {
    const juice = crit ? STRIKE_JUICE.crit : STRIKE_JUICE.hit;
    this.ring.flash(angle, width, crit ? CRIT_FLASH : HIT_FLASH, this.clock);
    const at = this.ring.placeAt(angle, 0);
    this.fx.play(juice.fx, { at: { stage: [at.x, at.y] } });
    this.hitStopUntil = Math.max(this.hitStopUntil, performance.now() + juice.hitStopMs);
    this.shake.at = performance.now();
    this.shake.ms = juice.shakeMs;
    this.shake.px = juice.shakePx;
    const above = this.ring.placeAt(angle, -POPUP_INSET);
    this.popup(text, crit ? 'crit' : 'hit', above);
    this.sound.play('attack');
  }

  /**
   * The juice of a blow that lands on the player (`HURT_JUICE`): its arc
   * flashes, an FX where it lands, a freeze-frame, a sound, the damage there,
   * and the HP bar shakes (harder when `hard`: hit in ATB debt). A blocked blow gets a lighter version in blue.
   */
  private takeHit(hit: IncomingHit, blocked: boolean, text: string, hard = false): void {
    const juice = blocked ? HURT_JUICE.blocked : HURT_JUICE.hurt;
    this.ring.flash(hit.angle, hit.width, blocked ? GUARD_FLASH : HURT_FLASH, this.clock);
    const at = this.ring.placeAt(hit.angle, 0);
    this.fx.play(juice.fx, { at: { stage: [at.x, at.y] } });
    this.hitStopUntil = Math.max(this.hitStopUntil, performance.now() + juice.hitStopMs);
    this.sound.play(juice.sound);
    this.popup(text, blocked ? 'block' : 'hurt', this.ring.placeAt(hit.angle, -POPUP_INSET));
    if (!blocked) this.store.hurt(hard);
  }

  /** Where the indicator was at a pointer event's time, working from the last frame. */
  private indicatorAt(timeStamp: number): number {
    // it isn't moving during a hit-stop
    if (timeStamp < this.hitStopUntil) return this.indicator;
    const offset = Phaser.Math.Clamp(timeStamp - this.frameWall, -MAX_TAP_OFFSET_MS, MAX_TAP_OFFSET_MS);
    return (((this.indicator + (this.speed() * offset) / 1000) % 360) + 360) % 360;
  }

  /** Pays bars for an action, into debt if there aren't enough, and marks what it took on the gauge. */
  private pay(cost: number): void {
    const from = this.store.atb;
    this.store.setAtb(from - cost);
    this.store.setPayment({ id: this.nextId++, from, to: from - cost });
    this.lastSpentAt = this.clock;
  }

  private updateAtb(seconds: number): void {
    if (this.store.blocking) {
      const block = ACTIONS.block;
      if (block.kind === 'block') this.store.setAtb(Math.max(0, this.store.atb - block.costPerSecond * seconds));
      this.lastSpentAt = this.clock;
      if (this.store.atb <= 0) {
        // guard break
        this.stopBlocking();
        this.stunnedUntil = this.clock + GUARD_BREAK_MS;
        this.store.setStunned(true);
        this.popup('guard break', 'hurt');
        this.sound.play('stamina-depleted');
      }
      return;
    }
    const { atb } = this.store;
    if (this.clock - this.lastSpentAt < ATB.pauseMs || atb >= ATB.bars) return;
    this.store.setAtb(refill(atb, seconds, ATB.secondsPerBar, ATB.bars));
  }

  private stopBlocking(): void {
    if (this.store.blocking) this.store.setBlocking(false);
  }

  /**
   * One action at a time: once the last one is over and its gap has passed,
   * announces the next, typing its name out, then puts its hits on the ring after `announceMs`.
   */
  private updateEnemy(): void {
    if (this.announced) {
      this.typeAnnouncement();
      if (this.clock < this.announced.hitsAt) return;
      this.placeHits(this.announced.attack);
      this.announced = null;
      // the announcement has done its job once the hits are on the ring, with their own boxes
      this.store.setEnemyAction(null);
      return;
    }
    if (this.hits.length > 0 || this.clock < this.nextAttackAt) return;
    this.announce(Phaser.Utils.Array.GetRandom(this.enemy.attacks) as EnemyAttackDef);
  }

  private announce(attack: EnemyAttackDef): void {
    this.store.setEnemyAction(attack.name);
    const { announceMs } = this.enemy;
    const letterMs = Math.min(LETTER_MS, (announceMs * ANNOUNCE_TYPING_SHARE) / attack.name.length);
    this.announced = { attack, at: this.clock, letterMs, hitsAt: this.clock + announceMs };
  }

  /**
   * Reveals the announcement's letters on the battle clock (so it holds through
   * hit-stops like the hits do), blipping in the enemy's voice.
   */
  private typeAnnouncement(): void {
    if (!this.announced) return;
    const { attack, at, letterMs } = this.announced;
    const { name } = attack;
    const revealed = Math.min(name.length, Math.floor((this.clock - at) / letterMs));
    if (revealed <= this.store.announceRevealed) return;
    this.voicebox.blip(name[revealed - 1]);
    this.store.setAnnounceRevealed(revealed);
  }

  /** Puts all of an action's hits on the ring, each with a countdown box. */
  private placeHits(attack: EnemyAttackDef): void {
    // aimed at a body zone, so the blow comes from somewhere on the body
    const aim = Phaser.Utils.Array.GetRandom(ZONES).angle as number;
    for (const def of attack.hits) {
      const hit: IncomingHit = {
        id: this.nextId++,
        angle: (aim + def.offset) % 360,
        width: def.width,
        color: ATTACK_COLOR,
        avoided: false,
        damage: def.damage,
        landsAt: this.clock + def.windupMs,
        landed: false,
      };
      this.hits.push(hit);
      const place = this.ring.placeAt(hit.angle, MARKER_BEYOND);
      this.store.addMarker({
        id: hit.id,
        name: def.name ?? attack.name,
        color: cssColor(ATTACK_COLOR),
        x: place.x,
        y: place.y,
        shownAt: this.clock,
        landsAt: hit.landsAt,
      });
    }
  }

  /** Lands every hit whose wind-up is over; the action ends with its last hit. */
  private landHits(): void {
    let landedAny = false;
    for (const hit of this.hits) {
      // a blow that ended the fight ends the action too: the rest don't land
      if (this.store.result) return;
      if (hit.landed || this.clock < hit.landsAt) continue;
      hit.landed = true;
      landedAny = true;
      this.store.removeMarker(hit.id);
      if (hit.avoided) continue;

      const block = ACTIONS.block;
      const blocking = this.store.blocking && block.kind === 'block';
      const { atb, inDebt } = this.store;
      const damage = damageTaken(hit.damage, {
        blockReduction: blocking ? block.reduction : 0,
        atb,
        debtDamage: ATB.debtDamage,
      });
      const doubled = inDebt ? ` ×${ATB.debtDamage}` : '';
      if (blocking) this.takeHit(hit, true, damage > 0 ? `blocked -${damage}${doubled}` : 'blocked');
      else this.takeHit(hit, false, `-${damage}${doubled}`, inDebt);
      if (damage > 0) this.lastBlow = damage;
      this.store.setPlayerHealth(Math.max(0, this.store.playerHealth - damage));
      if (this.store.playerHealth === 0) this.end('lost');
    }
    if (!landedAny || this.hits.some((hit) => !hit.landed)) return;

    this.hits = [];
    this.store.setEnemyAction(null);
    this.pauseAfterAction();
  }

  /** A short gap before the round's next action, or a rest once the round is over. */
  private pauseAfterAction(): void {
    const { rounds } = this.enemy;
    this.actionsLeftInRound -= 1;
    if (this.actionsLeftInRound > 0) {
      this.nextAttackAt = this.clock + randomBetween(rounds.gapMs);
      return;
    }
    this.actionsLeftInRound = randomCount(rounds.actions);
    this.nextAttackAt = this.clock + randomBetween(rounds.restMs);
  }

  /** A strike, evade or parry that found nothing. */
  private miss(): void {
    this.popup('miss', 'miss');
    this.sound.play(MISS_SOUND);
  }

  private damageEnemy(damage: number): void {
    this.store.setEnemy(this.enemy.name, Math.max(0, this.store.enemyHealth - damage));
    if (this.store.enemyHealth === 0) this.end('won');
  }

  private end(result: 'won' | 'lost' | 'fled'): void {
    if (this.store.result) return;
    this.stopBlocking();
    this.hits = [];
    this.announced = null;
    this.store.setEnemyAction(null);
    this.store.clearMarkers();
    this.store.setResult(result);
  }

  /** Text over the stage; at a point (fractions of the stage) if given, else low in the middle. */
  private popup(text: string, kind: PopupKind, at?: { x: number; y: number }): void {
    const id = this.nextId++;
    this.store.addPopup({ id, text, kind, ...at });
    this.time.delayedCall(POPUP_MS, () => this.store.removePopup(id));
  }
}
