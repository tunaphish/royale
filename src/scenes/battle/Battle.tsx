import * as Phaser from 'phaser';
import * as React from 'react';
import ReactOverlay from '../../plugins/ReactOverlay';
import type { FxSystem, SceneLight } from '../../fx/FxSystem';
import { Stage } from '../../stage/Stage';
import {
  ATTACK_COLOR,
  BIG_HIT,
  CAST_JUICE,
  DEFEND_JUICE,
  ENEMIES,
  HEAVY_ATTACK_COLOR,
  HURT_JUICE,
  LIMBS,
  SHATTER_JUICE,
  SOUNDS,
  STRIKE_JUICE,
  duelRules,
} from '../../data/battle';
import { Duel, type DuelEvent, type IncomingHit } from '../../model/battle/duel';
import { critArc, type Arc } from '../../model/battle/ring';
import { LIMB_ORDER, type EnemyDef, type LimbId } from '../../model/battle/types';
import { LETTER_MS } from '../story/StoryPlayer';
import { characterName } from '../../data/characters';
import { resolveVoice, Voicebox } from '../story/Voicebox';
import { BattleStore, type AnnounceKind, type PopupKind } from './battleStore';
import { Ring } from './Ring';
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
  /** `you`: the player ambushed them and starts with a Skill unlock ready. `them`: they attack from the first moment. */
  ambush?: 'you' | 'them';
  /** Shows a Flee button. */
  fleeable?: boolean | string;
  /** The scene to go back to when the fight ends, handed a `{ fight: FightOutcome }`. */
  returnTo?: string;
};

/** How long the screen fades in and out, like School's. */
const FADE_MS = 500;
/** Ring flash colors. */
const HIT_FLASH = 0xf7f6f2;
const CRIT_FLASH = 0xffd25e;
const HURT_FLASH = 0xff2a3c;
const GUARD_FLASH = 0x4ea8de;
const EVADE_FLASH = 0x7fd38a;
const CLASH_FLASH = 0xf7f6f2;
/** How far inside the ring a blow's popup appears, in stage pixels. */
const POPUP_INSET = 30;
/** How long a popup stays over the stage. */
const POPUP_MS = 900;
/** Furthest a tap is judged from the last frame, either way (a stalled frame shouldn't move the judgement far). */
const MAX_TAP_OFFSET_MS = 100;
/** The share of `announceMs` an announcement's name types out in, at most: long names type faster. */
const ANNOUNCE_TYPING_SHARE = 0.6;
/** Where a hit's countdown box sits from the ring, in stage pixels: inside it. */
const MARKER_BEYOND = -38;
/** Where an enemy technique's badge sits from the ring, beside its limb: just outside. */
const BADGE_BEYOND = 34;
/** How long the enemy's pose takes to fade in and out when it casts: quicker than a story's still. */
const POSE_FADE_MS = 180;
/** Where FX on the player's side play (a shatter): low in the middle of the stage. */
const PLAYER_SPOT = { x: 0.5, y: 0.9 };

const cssColor = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

/** A juice entry: an FX where it happens, a freeze-frame, maybe a sound and a shake. */
interface Juice {
  fx: string;
  hitStopMs: number;
  sound?: string;
  shakePx?: number;
  shakeMs?: number;
}

/**
 * The escalating duel (`docs/battle.md`): 1v1 in real time. One action
 * button (tap to strike or clash where the indicator is, hold to block),
 * technique slots enabled on a timer, and an enemy who casts techniques on a
 * script. The rules are `model/battle/duel.ts`; this scene
 * feeds it input and time, draws the ring, and plays what it reports.
 */
export class Battle extends Phaser.Scene {
  reactOverlay: ReactOverlay;
  fx: FxSystem;
  /** Made once and reset each fight. */
  readonly store = new BattleStore();
  /** The view reports the stage's box to it. */
  stage: Stage;
  duel: Duel;

  private ring: Ring;
  /** The enemy's shake after a blow, in wall-clock time so it runs through the hit-stop. */
  private shake = { at: 0, ms: 0, px: 0 };
  /** TEST: the light that follows the indicator. */
  private indicatorLight: SceneLight;
  private enemy: EnemyDef;
  /** Types the enemy's announcements in its voice. */
  private voicebox: Voicebox;
  /** How fast the announcement types, ms a letter. */
  private announceLetterMs = LETTER_MS;

  /** `performance.now()` at the last frame, to judge taps between frames. */
  private frameWall = 0;
  /** `performance.now()` a hit-stop ends at: until then the battle holds still. */
  private hitStopUntil = 0;
  private nextId = 0;
  /** Counts fights, to remount the view on each (see `create`). */
  private fight = 0;
  private setup: BattleData = {};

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
    this.indicatorLight = this.fx.addLight({ x: 0, y: 0, color: '#ffe8c0', intensity: 1.6, radius: 360, height: 0.2 });
    this.ring = new Ring(this);
    this.cameras.main.fadeIn(FADE_MS);

    const hp = Number(this.setup.hp);
    this.duel = new Duel(duelRules(this.enemy), {
      health: Number.isFinite(hp) && hp > 0 ? hp : undefined,
      ambush: this.setup.ambush,
    });
    this.frameWall = performance.now();
    this.hitStopUntil = 0;

    this.store.reset();
    this.store.setEnemy(this.enemy.name, this.duel.enemy.health, this.enemy.health);
    this.store.setEnemyTechniques(
      this.enemy.techniques.map((def) => ({ name: def.name, icon: def.icon, limb: def.limb, online: false, stacks: 0, x: 0, y: 0 })),
    );
    this.sync();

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

  /** TEST: puts the indicator light on the indicator's tip. Run after the ring's layout. */
  private moveIndicatorLight(): void {
    const a = Phaser.Math.DegToRad(this.duel.indicator - 90);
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

  update(_time: number, delta: number): void {
    this.frameWall = performance.now();
    this.ring.layout(this.stage.width, this.stage.height);
    this.moveIndicatorLight();
    this.shakeEnemy();
    // hit-stop: everything holds for a beat when a blow lands
    if (!this.duel.result && this.frameWall >= this.hitStopUntil) {
      this.play(this.duel.tick(delta));
      this.typeAnnouncement();
    }
    this.sync();
    this.ring.draw(this.duel.indicator, this.duel.hits, this.duel.clock, this.duel.guarding, this.duel.charge);
  }

  // ---- input, from the view

  /** The action button went down. `timeStamp` is the pointer event's, to judge where the indicator was. */
  pressButton(timeStamp: number): void {
    this.play(this.duel.pressButton(this.indicatorAt(timeStamp)));
  }

  /** The action button was let go: a tap goes off, a guard comes down, a charge goes off. */
  releaseButton(timeStamp: number): void {
    this.play(this.duel.releaseButton(this.indicatorAt(timeStamp)));
  }

  /** A technique slot went down: holding an enabled one shatters it. */
  pressSlot(limb: LimbId): void {
    this.play(this.duel.pressSlot(limb));
  }

  /** The held slot was let go: a quick tap enables a technique (with a Skill unlock ready), commits an enabled one, or unselects it. */
  releaseSlot(): void {
    this.play(this.duel.releaseSlot());
  }

  hover(): void {
    this.sound.play('choice-hover');
  }

  /** Runs from the fight, if this one allows it. */
  flee(): void {
    if (!this.fleeable) return;
    this.sound.play('menu-exit');
    this.play(this.duel.flee());
  }

  /** Fades out and goes back to the scene that started the fight, with how it went. */
  goBack(): void {
    const { returnTo } = this.setup;
    const { result } = this.duel;
    if (!returnTo || !result || this.store.leaving) return;
    this.sound.play('choice-select');
    this.store.setLeaving(true);
    this.cameras.main.fadeOut(FADE_MS);
    const fight = { outcome: result, hp: Math.ceil(this.duel.health), lastBlow: this.duel.lastBlow };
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

  /** Where the indicator was at a pointer event's time, working from the last frame. */
  private indicatorAt(timeStamp: number): number {
    const { indicator } = this.duel;
    // it isn't moving during a hit-stop
    if (timeStamp < this.hitStopUntil) return indicator;
    const offset = Phaser.Math.Clamp(timeStamp - this.frameWall, -MAX_TAP_OFFSET_MS, MAX_TAP_OFFSET_MS);
    return (((indicator + (this.duel.indicatorSpeed * offset) / 1000) % 360) + 360) % 360;
  }

  // ---- showing what happened

  /** Plays what the duel reports: juice, sounds, popups, the announcement and the countdowns. */
  private play(events: DuelEvent[]): void {
    for (const event of events) this.playOne(event);
  }

  private playOne(event: DuelEvent): void {
    switch (event.kind) {
      case 'strike': {
        const juice = event.charged ? STRIKE_JUICE.charged : event.crit ? STRIKE_JUICE.crit : STRIKE_JUICE.hit;
        this.blowLands(event.arc, juice, event.crit || event.charged ? CRIT_FLASH : HIT_FLASH);
        this.sound.play('attack');
        // super armor halved it; armor took some off
        const damage = `${event.damage}${event.halved ? ' ½' : ''}${event.armored > 0 ? ` (−${event.armored})` : ''}`;
        const text = event.crit ? `CRIT ${damage}!` : damage;
        this.popup(text, event.crit || event.charged ? 'crit' : 'hit', this.ring.placeAt(event.arc.angle, -POPUP_INSET));
        return;
      }
      case 'warded':
        this.ring.flash(event.arc.angle, event.arc.width, GUARD_FLASH, this.duel.clock);
        this.sound.play(SOUNDS.warded);
        this.popup('warded', 'block', this.ring.placeAt(event.arc.angle, -POPUP_INSET));
        return;
      case 'parried':
        // the stance turned it aside; its counter comes as hits
        this.ring.flash(event.arc.angle, event.arc.width, GUARD_FLASH, this.duel.clock);
        this.sound.play(SOUNDS.parried);
        this.popup('parried!', 'block', this.ring.placeAt(event.arc.angle, -POPUP_INSET));
        return;
      case 'stance':
        // announced, and shown for as long as it's up
        this.announce(event.name, 'stance');
        this.sound.play(SOUNDS.stance);
        return;
      case 'stance-end':
        this.store.setEnemyAction(null);
        if (event.broken) {
          this.sound.play(SOUNDS.enemyBroken);
          this.popup(`${event.name} broken!`, 'broken');
        }
        return;
      case 'miss':
        this.popup('miss', 'miss');
        this.sound.play(SOUNDS.miss);
        return;
      case 'clash':
        // what the blow didn't cover spills over as stamina
        this.answer(event.hit, event.spill > 0 ? DEFEND_JUICE.clash : DEFEND_JUICE.parry, event.crit ? CRIT_FLASH : CLASH_FLASH, event.crit ? 'CRIT CLASH!' : 'CLASH', event.crit ? 'crit' : 'clash');
        return;
      case 'answer': {
        // how an answer looks is its `look`: a parry, an evade, a sweep of the whole ring
        if (event.look === 'sweep') {
          for (const hit of event.hits) this.ring.flash(hit.angle, hit.width, CLASH_FLASH, this.duel.clock);
          this.juice(DEFEND_JUICE.sweep, this.ringCentre());
          this.popup('SWEEP', 'parry');
          return;
        }
        const crit = event.crit ? 'CRIT ' : '';
        if (event.look === 'parry') this.answer(event.hits[0], DEFEND_JUICE.parry, event.crit ? CRIT_FLASH : CLASH_FLASH, `${crit}PARRY`, 'parry');
        else this.answer(event.hits[0], DEFEND_JUICE.evade, event.crit ? CRIT_FLASH : EVADE_FLASH, `${crit}EVADE`, 'avoid');
        return;
      }
      case 'hurt':
        // blocked, it cost stamina instead; exhausted, it hit twice as hard
        this.takeHit(event.hit, event.blocked, event.blocked ? 'blocked' : `-${event.damage}${event.exhausted ? ' ×2' : ''}`);
        return;
      case 'exhausted':
        return;
      case 'short':
        this.sound.play(SOUNDS.short);
        return;
      case 'guard':
        this.sound.play(SOUNDS.guard);
        return;
      case 'charge':
        this.sound.play(SOUNDS.charge);
        return;
      case 'thorns':
        this.sound.play(SOUNDS.thorns);
        this.popup('thorns!', 'hurt');
        return;
      case 'announce':
        this.announce(event.attack.name, 'attack');
        return;
      case 'cast':
        // the enemy's moment: its technique's name at the top, typed in its voice, in its pose
        this.announce(event.name, 'technique');
        this.sound.play(SOUNDS.enemyCast);
        // a pose is the enemy's own art, so one dressed as someone else keeps their look
        if (event.pose && !this.setup.dressAs) this.stage.setStill(event.pose, POSE_FADE_MS);
        return;
      case 'hits':
        // the announcement has done its job once the hits are on the ring, with their own boxes (a stance's stays up)
        if (!this.duel.enemy.stance) this.store.setEnemyAction(null);
        for (const hit of event.hits) this.addMarker(hit);
        return;
      case 'enemy-online':
        this.store.setEnemyAction(null);
        this.stage.setStill(null, POSE_FADE_MS);
        this.sound.play(SOUNDS.enemyOnline);
        this.juice(CAST_JUICE, this.ring.placeAt(LIMBS[event.limb].angle, 0));
        return;
      case 'enemy-broken':
        this.sound.play(SOUNDS.enemyBroken);
        this.popup(`${event.name} broken!`, 'broken', this.ring.placeAt(LIMBS[event.limb].angle, BADGE_BEYOND));
        return;
      case 'enabled':
        this.sound.play(SOUNDS.enabled);
        return;
      case 'skill-ready':
        this.sound.play(SOUNDS.skillReady);
        return;
      case 'shatter':
        this.juice(SHATTER_JUICE, PLAYER_SPOT);
        this.store.healed();
        this.popup(event.healed > 0 ? `+${Math.round(event.healed)}` : 'shattered', 'heal', { x: 0.5, y: 0.75 });
        return;
      case 'commit':
        this.sound.play(SOUNDS.commit);
        this.popup(event.name, 'technique');
        return;
      case 'uncommit':
      case 'zone-end':
        this.sound.play(SOUNDS.uncommit);
        return;
      case 'end':
        this.store.setEnemyAction(null);
        this.stage.setStill(null);
        this.store.clearMarkers();
        this.store.setResult(event.result);
        return;
    }
  }

  /** The middle of the ring, as fractions of the stage. */
  private ringCentre(): { x: number; y: number } {
    return this.ring.placeAt(0, -this.ring.radius);
  }

  /** An FX at a point (fractions of the stage), a freeze-frame, and its sound if it has one. */
  private juice(juice: Juice, at: { x: number; y: number }): void {
    this.fx.play(juice.fx, { at: { stage: [at.x, at.y] } });
    this.hitStopUntil = Math.max(this.hitStopUntil, performance.now() + juice.hitStopMs);
    if (juice.sound) this.sound.play(juice.sound);
  }

  private shakeFor(juice: Juice): void {
    if (!juice.shakePx || !juice.shakeMs) return;
    this.shake.at = performance.now();
    this.shake.ms = juice.shakeMs;
    this.shake.px = juice.shakePx;
  }

  /** A blow that lands on the enemy: the arc flashes, an FX bursts there, a freeze-frame, the enemy shakes. */
  private blowLands(arc: Arc, juice: Juice, flash: number): void {
    this.ring.flash(arc.angle, arc.width, flash, this.duel.clock);
    this.juice(juice, this.ring.placeAt(arc.angle, 0));
    this.shakeFor(juice);
  }

  /** Answering an attack (a clash, a parry): its arc flashes, an FX where it would have landed, the word there. */
  private answer(hit: IncomingHit, juice: Juice, flash: number, text: string, kind: PopupKind): void {
    this.ring.flash(hit.angle, hit.width, flash, this.duel.clock);
    this.juice(juice, this.ring.placeAt(hit.angle, 0));
    this.shakeFor(juice);
    this.popup(text, kind, this.ring.placeAt(hit.angle, -POPUP_INSET));
  }

  /** A blow that lands on the player (`HURT_JUICE`); a blocked blow gets a lighter version in blue. */
  private takeHit(hit: IncomingHit, blocked: boolean, text: string): void {
    const juice = blocked ? HURT_JUICE.blocked : HURT_JUICE.hurt;
    this.ring.flash(hit.angle, hit.width, blocked ? GUARD_FLASH : HURT_FLASH, this.duel.clock);
    this.juice(juice, this.ring.placeAt(hit.angle, 0));
    this.popup(text, blocked ? 'block' : 'hurt', this.ring.placeAt(hit.angle, -POPUP_INSET));
    if (!blocked) this.store.hurt();
  }

  private announce(name: string, kind: AnnounceKind): void {
    this.store.setEnemyAction(name, kind);
    const ms = kind === 'technique' ? this.enemy.castMs : this.enemy.announceMs;
    this.announceLetterMs = Math.min(LETTER_MS, (ms * ANNOUNCE_TYPING_SHARE) / name.length);
  }

  /**
   * Reveals the announcement's letters on the battle clock (so it holds through
   * hit-stops like the hits do), blipping in the enemy's voice.
   */
  private typeAnnouncement(): void {
    const { enemy } = this.duel;
    const at = enemy.announced?.at ?? enemy.casting?.at ?? enemy.stance?.at;
    const name = this.store.enemyAction;
    if (at === undefined || !name) return;
    const revealed = Math.min(name.length, Math.floor((this.duel.clock - at) / this.announceLetterMs));
    if (revealed <= this.store.announceRevealed) return;
    this.voicebox.blip(name[revealed - 1]);
    this.store.setAnnounceRevealed(revealed);
  }

  private addMarker(hit: IncomingHit): void {
    const place = this.ring.placeAt(hit.angle, MARKER_BEYOND);
    const heavy = hit.damage >= BIG_HIT;
    this.store.addMarker({
      id: hit.id,
      name: hit.name,
      color: cssColor(heavy ? HEAVY_ATTACK_COLOR : ATTACK_COLOR),
      heavy,
      x: place.x,
      y: place.y,
      shownAt: hit.shownAt,
      landsAt: hit.landsAt,
    });
  }

  /** Text over the stage; at a point (fractions of the stage) if given, else low in the middle. */
  private popup(text: string, kind: PopupKind, at?: { x: number; y: number }): void {
    const id = this.nextId++;
    this.store.addPopup({ id, text, kind, ...at });
    this.time.delayedCall(POPUP_MS, () => this.store.removePopup(id));
  }

  /** Copies what the view shows from the duel into the store, rounded so views re-render only on change. */
  private sync(): void {
    const { duel, store } = this;
    const { player } = duel.rules;
    store.setClock(duel.clock);
    store.setHealth(duel.health, player.health);
    store.setEnemy(this.enemy.name, duel.enemy.health);
    store.setStamina(duel.stamina, player.stamina.max, player.stamina.tapCost, duel.payment);
    store.setSkill(duel.skillProgress);
    store.setButton(duel.buttonMode, duel.charge ?? 0);
    for (const technique of duel.loadout) store.setSlot(technique.limb, duel.slotView(technique.limb));

    // badges sit beside the ring, which has no size until its first layout
    if (this.ring.radius > 0) this.enemy.techniques.forEach((def, i) => {
      const at = this.ring.placeAt(LIMBS[def.limb].angle, BADGE_BEYOND);
      store.setEnemyTechnique(i, {
        online: duel.enemy.techniques[i].online,
        stacks: def.effect.kind === 'momentum' ? duel.enemy.momentum : 0,
        x: Math.round(at.x * 1000) / 1000,
        y: Math.round(at.y * 1000) / 1000,
      });
    });

    this.ring.setLook({
      crit: Object.fromEntries(LIMB_ORDER.map((limb) => [limb, critArc(LIMBS[limb])])) as Record<LimbId, Arc>,
      warded: Object.fromEntries(LIMB_ORDER.map((limb) => [limb, duel.isWarded(limb)])) as Record<LimbId, boolean>,
      armored: Object.fromEntries(LIMB_ORDER.map((limb) => [limb, duel.enemy.armor(limb) > 0])) as Record<LimbId, boolean>,
      stance: duel.enemy.stanceUp !== null,
    });

    // countdowns go when their hit is answered or lands
    for (const marker of store.markers) {
      const hit = duel.hits.find((h) => h.id === marker.id);
      if (!hit || hit.answered || hit.landed) store.removeMarker(marker.id);
    }
  }
}
