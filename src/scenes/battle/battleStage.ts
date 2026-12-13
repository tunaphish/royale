import * as Phaser from 'phaser';
import type { FxSystem, SceneLight } from '../../fx/FxSystem';
import { DEPTH } from '../../fx/types';
import type { Stage } from '../../stage/Stage';
import { LIMBS } from '../../data/battle';
import {
  CAST_JUICE,
  DEFEND_JUICE,
  FLASH,
  HURT_JUICE,
  POPUP_MS,
  POPUPS,
  POSE_FADE_MS,
  SHATTER_JUICE,
  SOUNDS,
  STRIKE_JUICE,
  type Juice,
  type PopupStyle,
} from '../../data/battleLook';
import { BATTLE_TEXT } from '../../data/battleText';
import type { DuelEvent, IncomingHit } from '../../model/battle/duel';
import { BADGE_BEYOND } from '../../model/battle/view';
import type { Arc } from '../../model/battle/ring';
import type { EnemyDef } from '../../model/battle/types';
import { resolveVoice, Voicebox } from '../story/Voicebox';
import type { BattleStore } from './battleStore';
import { Ring } from './Ring';

/** How far inside the ring a blow's popup appears, in stage pixels. */
const POPUP_INSET = 30;
/** Where FX on the player's side play (a shatter): low in the middle of the stage. */
const PLAYER_SPOT = { x: 0.5, y: 0.9 };
/** Where a popup with no place of its own appears: low in the middle. */
const LOW_MIDDLE = { x: 0.5, y: 0.8 };
/** Popups' font: the game's. */
const POPUP_FONT = 'rainyhearts';

/**
 * The battle as Phaser draws it: the ring, the FX, the enemy's shake and
 * pose, the indicator's light, sounds, and popups. It's the stage's
 * counterpart of `BattleView`: dumb. Each frame it draws what the store says
 * (`update`); and it shows the moments the scene hands it (`play`, the duel's
 * events), deciding only how they look. It decides nothing about the fight,
 * and writes nothing back.
 */
export class BattleStage {
  private readonly ring: Ring;
  /** TEST: the light that follows the indicator. */
  private readonly indicatorLight: SceneLight;
  /** Types the enemy's announcements in its voice. */
  private readonly voicebox: Voicebox;
  /** The enemy's shake after a blow, on Phaser's clock so it plays through the hit-stop (and stops with the game). */
  private shake = { at: 0, ms: 0, px: 0 };
  /** The announcement whose letters have blipped so far, and how many. */
  private blipped = { name: null as string | null, letters: 0 };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly fx: FxSystem,
    private readonly stage: Stage,
    private readonly store: BattleStore,
    private readonly enemy: EnemyDef,
    /** Dressed as someone else: the enemy's poses are its own art, so they're skipped. */
    private readonly dressedAs: boolean,
    /** The mood it's fought in: the place's, or dim. */
    mood: string,
  ) {
    this.ring = new Ring(scene);
    // a light that follows the indicator, in the place's mood
    this.fx.setMood(mood, { fade: 0 });
    this.indicatorLight = this.fx.addLight({ x: 0, y: 0, color: '#ffe8c0', intensity: 1.6, radius: 360, height: 0.2 });
    this.voicebox = new Voicebox(scene);
    this.voicebox.voice = resolveVoice(enemy.character);
  }

  destroy(): void {
    this.voicebox.destroy();
  }

  /** Draws the frame from the store: the ring, the indicator's light, the enemy's shake, the announcement's blips. */
  update(): void {
    const { store } = this;
    this.ring.layout(this.stage.width, this.stage.height);
    if (store.look) this.ring.setLook(store.look);
    this.ring.draw(store.indicator, store.ringHits, store.clock, store.guarding, store.charging);
    this.moveIndicatorLight(store.indicator);
    this.shakeEnemy();
    this.blipAnnouncement();
  }

  /** TEST: puts the indicator light on the indicator's tip. */
  private moveIndicatorLight(indicator: number): void {
    const a = Phaser.Math.DegToRad(indicator - 90);
    this.indicatorLight.x = this.ring.x + Math.cos(a) * this.ring.radius;
    this.indicatorLight.y = this.ring.y + Math.sin(a) * this.ring.radius;
  }

  /**
   * Jolts the enemy's portrait side to side, fading out. The stage places the
   * portrait on its own update, which runs before this one, so this nudges it each frame.
   */
  private shakeEnemy(): void {
    const t = (this.scene.time.now - this.shake.at) / this.shake.ms;
    if (!(t >= 0 && t < 1)) return;
    const image = this.stage.characterImage(this.enemy.character);
    if (!image) return;
    const strength = this.shake.px * (1 - t);
    image.x += Phaser.Math.FloatBetween(-1, 1) * strength;
    image.y += Phaser.Math.FloatBetween(-0.4, 0.4) * strength;
  }

  /** A blip in the enemy's voice for each letter of the announcement as it types out. */
  private blipAnnouncement(): void {
    const { enemyAction: name, announceRevealed: revealed } = this.store;
    if (name !== this.blipped.name) this.blipped = { name, letters: 0 };
    if (!name || revealed <= this.blipped.letters) return;
    this.voicebox.blip(name[revealed - 1]);
    this.blipped.letters = revealed;
  }

  // ---- moments

  /** Shows what happened: FX, flashes, shakes, sounds, popups, the pose. */
  play(events: readonly DuelEvent[]): void {
    for (const event of events) this.playOne(event);
  }

  private playOne(event: DuelEvent): void {
    const { clock } = this.store;
    switch (event.kind) {
      case 'strike': {
        const juice = event.charged ? STRIKE_JUICE.charged : event.crit ? STRIKE_JUICE.crit : STRIKE_JUICE.hit;
        const big = event.crit || event.charged;
        this.blowLands(event.arc, juice, big ? FLASH.crit : FLASH.hit);
        this.scene.sound.play('attack');
        // super armor halved it; armor took some off
        const damage = BATTLE_TEXT.popup.damage(event.damage, event.halved, event.armored);
        this.popup(event.crit ? BATTLE_TEXT.popup.crit(damage) : damage, big ? 'crit' : 'hit', this.ring.placeAt(event.arc.angle, -POPUP_INSET));
        return;
      }
      case 'warded':
        this.ring.flash(event.arc.angle, event.arc.width, FLASH.guard, clock);
        this.scene.sound.play(SOUNDS.warded);
        this.popup(BATTLE_TEXT.popup.warded, 'block', this.ring.placeAt(event.arc.angle, -POPUP_INSET));
        return;
      case 'parried':
        this.ring.flash(event.arc.angle, event.arc.width, FLASH.guard, clock);
        this.scene.sound.play(SOUNDS.parried);
        this.popup(BATTLE_TEXT.popup.parried, 'block', this.ring.placeAt(event.arc.angle, -POPUP_INSET));
        return;
      case 'stance':
        this.scene.sound.play(SOUNDS.stance);
        return;
      case 'stance-end':
        if (!event.broken) return;
        this.scene.sound.play(SOUNDS.enemyBroken);
        this.popup(BATTLE_TEXT.popup.broken(event.name), 'broken');
        return;
      case 'miss':
        this.popup(BATTLE_TEXT.popup.miss, 'miss');
        this.scene.sound.play(SOUNDS.miss);
        return;
      case 'clash':
        // a clean clash (nothing spilled over) rings out like a parry
        this.answer(event.hit, event.spill > 0 ? DEFEND_JUICE.clash : DEFEND_JUICE.parry, event.crit ? FLASH.crit : FLASH.clash, event.crit ? BATTLE_TEXT.popup.critClash : BATTLE_TEXT.popup.clash, event.crit ? 'crit' : 'clash');
        return;
      case 'answer': {
        // how an answer looks is its `look`: a parry, an evade, a sweep of the whole ring
        if (event.look === 'sweep') {
          for (const hit of event.hits) this.ring.flash(hit.angle, hit.width, FLASH.clash, clock);
          this.juice(DEFEND_JUICE.sweep, this.ringCentre());
          this.popup(BATTLE_TEXT.popup.sweep, 'parry');
          return;
        }
        if (event.look === 'parry') this.answer(event.hits[0], DEFEND_JUICE.parry, event.crit ? FLASH.crit : FLASH.clash, BATTLE_TEXT.popup.parry(event.crit), 'parry');
        else this.answer(event.hits[0], DEFEND_JUICE.evade, event.crit ? FLASH.crit : FLASH.evade, BATTLE_TEXT.popup.evade(event.crit), 'avoid');
        return;
      }
      case 'hurt':
        // guarded, it cost stamina instead; exhausted, it hit twice as hard
        this.takeHit(event.hit, event.blocked, event.blocked ? BATTLE_TEXT.popup.blocked : BATTLE_TEXT.popup.hurt(event.damage, event.exhausted));
        return;
      case 'short':
        this.scene.sound.play(SOUNDS.short);
        return;
      case 'guard':
        this.scene.sound.play(SOUNDS.guard);
        return;
      case 'charge':
        this.scene.sound.play(SOUNDS.charge);
        return;
      case 'thorns':
        this.scene.sound.play(SOUNDS.thorns);
        this.popup(BATTLE_TEXT.popup.thorns, 'hurt');
        return;
      case 'cast':
        this.scene.sound.play(SOUNDS.enemyCast);
        // the enemy's moment: its pose (its own art, so not when it's dressed as someone else)
        if (event.pose && !this.dressedAs) this.stage.setStill(event.pose, POSE_FADE_MS);
        return;
      case 'enemy-online':
        this.stage.setStill(null, POSE_FADE_MS);
        this.scene.sound.play(SOUNDS.enemyOnline);
        this.juice(CAST_JUICE, this.ring.placeAt(LIMBS[event.limb].angle, 0));
        return;
      case 'enemy-broken':
        this.scene.sound.play(SOUNDS.enemyBroken);
        this.popup(BATTLE_TEXT.popup.broken(event.name), 'broken', this.ring.placeAt(LIMBS[event.limb].angle, BADGE_BEYOND));
        return;
      case 'enabled':
        this.scene.sound.play(SOUNDS.enabled);
        return;
      case 'skill-ready':
        this.scene.sound.play(SOUNDS.skillReady);
        return;
      case 'shatter':
        this.juice(SHATTER_JUICE, PLAYER_SPOT);
        this.popup(event.healed > 0 ? BATTLE_TEXT.popup.healed(event.healed) : BATTLE_TEXT.popup.shattered, 'heal', { x: 0.5, y: 0.75 });
        return;
      case 'commit':
        this.scene.sound.play(SOUNDS.commit);
        this.popup(event.name, 'technique');
        return;
      case 'uncommit':
      case 'zone-end':
        this.scene.sound.play(SOUNDS.uncommit);
        return;
      case 'end':
        this.stage.setStill(null);
        return;
      case 'announce':
      case 'hits':
      case 'exhausted':
        // shown through the store: the announcement, the hits on the ring, the gauge
        return;
      default: {
        // every kind of event is handled above: a new one won't compile until it's shown (or listed as shown through the store)
        const unhandled: never = event;
        return unhandled;
      }
    }
  }

  /** The middle of the ring, as fractions of the stage. */
  private ringCentre(): { x: number; y: number } {
    return this.ring.placeAt(0, -this.ring.radius);
  }

  /** An FX at a point (fractions of the stage), and its sound if it has one. */
  private juice(juice: Juice, at: { x: number; y: number }): void {
    this.fx.play(juice.fx, { at: { stage: [at.x, at.y] } });
    if (juice.sound) this.scene.sound.play(juice.sound);
  }

  private shakeFor(juice: Juice): void {
    if (!juice.shakePx || !juice.shakeMs) return;
    this.shake.at = this.scene.time.now;
    this.shake.ms = juice.shakeMs;
    this.shake.px = juice.shakePx;
  }

  /** A blow that lands on the enemy: the arc flashes, an FX bursts there, the enemy shakes. */
  private blowLands(arc: Arc, juice: Juice, flash: number): void {
    this.ring.flash(arc.angle, arc.width, flash, this.store.clock);
    this.juice(juice, this.ring.placeAt(arc.angle, 0));
    this.shakeFor(juice);
  }

  /** Answering an attack (a clash, a parry, an evade): its arc flashes, an FX where it would have landed, the word there. */
  private answer(hit: IncomingHit, juice: Juice, flash: number, text: string, style: PopupStyle): void {
    this.ring.flash(hit.angle, hit.width, flash, this.store.clock);
    this.juice(juice, this.ring.placeAt(hit.angle, 0));
    this.shakeFor(juice);
    this.popup(text, style, this.ring.placeAt(hit.angle, -POPUP_INSET));
  }

  /** A blow that lands on the player; a guarded one gets a lighter version in blue. */
  private takeHit(hit: IncomingHit, blocked: boolean, text: string): void {
    this.ring.flash(hit.angle, hit.width, blocked ? FLASH.guard : FLASH.hurt, this.store.clock);
    this.juice(blocked ? HURT_JUICE.blocked : HURT_JUICE.hurt, this.ring.placeAt(hit.angle, 0));
    this.popup(text, blocked ? 'block' : 'hurt', this.ring.placeAt(hit.angle, -POPUP_INSET));
  }

  // ---- popups

  /**
   * Short text over the stage, at a point (fractions of the stage) or low in
   * the middle, animated by its style's motion, then gone. Drawn on top and
   * unlit, so a dark mood doesn't dim it.
   */
  private popup(text: string, style: PopupStyle, at: { x: number; y: number } = LOW_MIDDLE): void {
    const look = POPUPS[style];
    const x = at.x * this.stage.width;
    const y = at.y * this.stage.height;
    const label = this.scene.add
      .text(x, y, text, {
        fontFamily: POPUP_FONT,
        fontSize: `${look.size}px`,
        color: look.color,
        stroke: '#1c1c1c',
        strokeThickness: 4,
        resolution: Math.max(1, window.devicePixelRatio),
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.top + 10);
    if (look.glow) label.setShadow(0, 0, look.glow, 8, true, true);
    const done = () => label.destroy();
    const ms = POPUP_MS;
    const tweens = this.scene.tweens;
    switch (look.motion) {
      case 'rise':
        tweens.add({ targets: label, y: y - 40, alpha: 0, duration: ms, ease: 'Quad.easeOut', onComplete: done });
        return;
      case 'slam':
        // lands big and tilted, settles, then rises and fades
        label.setScale(2.2).setAngle(-8).setAlpha(0);
        tweens.chain({
          targets: label,
          tweens: [
            { scale: 1, angle: -4, alpha: 1, duration: ms * 0.15, ease: 'Back.easeOut' },
            { y: y - 10, duration: ms * 0.45 },
            { y: y - 40, alpha: 0, duration: ms * 0.4, ease: 'Quad.easeIn' },
          ],
          onComplete: done,
        });
        return;
      case 'jolt':
        // shakes in, then sinks and fades
        label.setScale(1.8).setAlpha(0);
        tweens.chain({
          targets: label,
          tweens: [
            { scale: 1, alpha: 1, duration: ms * 0.1 },
            { x: x - 6, duration: ms * 0.06, yoyo: true, repeat: 1 },
            { y: y + 30, alpha: 0, duration: ms * 0.66, ease: 'Quad.easeIn' },
          ],
          onComplete: done,
        });
        return;
      case 'dash':
        // slides in from the left, then on out to the right
        label.setX(x - 24).setAlpha(0);
        tweens.chain({
          targets: label,
          tweens: [
            { x, alpha: 1, duration: ms * 0.15, ease: 'Quad.easeOut' },
            { x: x + 6, duration: ms * 0.45 },
            { x: x + 40, alpha: 0, duration: ms * 0.4, ease: 'Quad.easeIn' },
          ],
          onComplete: done,
        });
        return;
    }
  }
}
