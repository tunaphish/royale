import * as Phaser from 'phaser';
import type { FxSystem, SceneLight } from '../../fx/FxSystem';
import { addFisheye, type FisheyeFilter } from '../../fx/fisheye';
import { addImpact, type ImpactFilter } from '../../fx/impact';
import { ImpactState } from '../../fx/impactMotion';
import { LensState } from '../../fx/lensMotion';
import { DEPTH } from '../../fx/types';
import { Leaves } from '../../stage/Leaves';
import { Sigil } from '../../stage/Sigil';
import { SIGILS } from '../../data/sigils';
import { Opening, type OpeningBeat } from './opening';
import { RingSigil } from './RingSigil';
import type { Stage } from '../../stage/Stage';
import { FIGHT_BREATH } from '../../data/rigs/breathing';
import { CAST_GLOW_FROM } from '../../data/rigs/eyeGlow';
import {
  BATTLE_MOOD,
  CAST_JUICE,
  CHARGE_LENS,
  SUNDER_JUICE,
  CURSE_COLORS,
  DEFEND_JUICE,
  FIGHT_LEAVES,
  FLASH,
  HEAL_JUICE,
  HURT_JUICE,
  HIT_FLARE,
  HURT_FACE_MS,
  LANDED_FACE_MS,
  IGNITE_FLARE,
  IGNITE_JUICE,
  IMPACT,
  INDICATOR_LIGHT,
  OPENING,
  POPUP_MS,
  POPUPS,
  POSE_FADE_MS,
  REVEAL,
  RING_SIGIL,
  RIM_FX,
  SOUNDS,
  STAGGER_JUICE,
  STRIKE_JUICE,
  type Juice,
  type PopupStyle,
} from '../../data/battleLook';
import { BATTLE_TEXT } from '../../data/battleText';
import type { DuelEvent, IncomingHit } from '../../model/battle/duel';
import type { Arc } from '../../model/battle/ring';
import type { EnemyDef, EnemyTechniqueDef } from '../../model/battle/types';
import { castChannel } from '../../model/battle/view';
import { resolveVoice, Voicebox } from '../story/Voicebox';
import type { BattleStore } from './battleStore';
import { impactOf } from './impactOf';
import { Ring } from './Ring';

/** How far inside the ring a blow's popup appears, in stage pixels. */
const POPUP_INSET = 30;
/** Where a popup with no place of its own appears: low in the middle. */
const LOW_MIDDLE = { x: 0.5, y: 0.8 };
/** Popups' font: the game's. */
const POPUP_FONT = 'rainyhearts';

/**
 * The enemy's title at the top of the stage: its name, large, and its health
 * bar under it. Drawn behind the enemy's portrait
 * (`DEPTH.behind`), low enough that the top of its hair just touches the bar, and the
 * leaves (`FIGHT_LEAVES`) cover its ends, like a fighting game's banner.
 */
const TITLE = {
  /** From the stage's top to the name's top, in stage pixels. */
  top: 46,
  nameSize: 34,
  /** The bar's width as a share of the stage's, at most `barMax` pixels. */
  barShare: 0.72,
  barMax: 340,
  barHeight: 9,
  gap: 8,
  /** A solid edge round it, this thick; what's lost; what's left, in two flat steps (as the HUD's HP). */
  edge: 3,
  barEdge: 0x140a10,
  barBack: 0x3a1419,
  barFill: 0xe8505b,
  barShade: 0xa8303f,
} as const;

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
  /** The sigil the ring is part of. */
  private readonly ringSigil: RingSigil;
  /** The enemy's technique, floating behind it (`SIGILS`): its backlight. */
  private readonly sigil: Sigil | null;
  private readonly opening = new Opening(OPENING.times);
  private ignitedAt = -Infinity;
  /** The light that follows the indicator. */
  private readonly indicatorLight: SceneLight;
  /** Leaves close to the viewer (`FIGHT_LEAVES`). */
  private readonly leaves: Leaves;
  /** The lens a charge bends the stage with (`CHARGE_LENS`). */
  private readonly lens: FisheyeFilter | null;
  private readonly lensState = new LensState();
  /** The impact frame on the biggest blows (`IMPACT`). */
  private readonly impact: ImpactFilter | null;
  private readonly impactState = new ImpactState();
  /** Types the enemy's announcements in its voice. */
  private readonly voicebox: Voicebox;
  /** The enemy's shake after a blow, on Phaser's clock so it plays through the hit-stop (and stops with the game). */
  private shake = { at: 0, ms: 0, px: 0 };
  /** The last blow that landed: when (on Phaser's clock, like the shake), where on the ring, and how long its flare lasts. */
  private struck: { at: number; angle: number; look: { holdMs: number; fadeMs: number } } = { at: -Infinity, angle: 0, look: HIT_FLARE.hit };
  /** The announcement whose letters have blipped so far, and how many. */
  private blipped = { name: null as string | null, letters: 0 };
  /** The enemy's title: its name and health bar (`TITLE`). */
  private readonly title: { name: Phaser.GameObjects.Text; bar: Phaser.GameObjects.Graphics };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly fx: FxSystem,
    private readonly stage: Stage,
    private readonly store: BattleStore,
    private readonly enemy: EnemyDef,
    /** Dressed as someone else: the enemy's poses are its own art, so they're skipped. */
    private readonly dressedAs: boolean,
  ) {
    const sigil = SIGILS[enemy.character];
    this.sigil = Sigil.ready(scene, sigil) ? new Sigil(scene, fx, stage, sigil) : null;
    this.ringSigil = new RingSigil(scene, RING_SIGIL.color, RING_SIGIL.strength);
    this.ring = new Ring(scene);
    // it opens in the dark (`OPENING`); then the enemy is in shadow, and a light follows the indicator
    this.fx.setMood(OPENING.dark, { fade: 0 });
    this.indicatorLight = this.fx.addLight({ x: 0, y: 0, ...INDICATOR_LIGHT, on: false });
    this.leaves = new Leaves(scene, fx, stage, FIGHT_LEAVES);
    this.lens = addFisheye(scene);
    this.impact = addImpact(scene);
    this.voicebox = new Voicebox(scene);
    this.voicebox.voice = resolveVoice(enemy.character);
    this.title = {
      name: scene.add
        .text(0, 0, '', {
          fontFamily: POPUP_FONT,
          fontSize: `${TITLE.nameSize}px`,
          color: '#f7f6f2',
          stroke: '#140a10',
          strokeThickness: 6,
          resolution: Math.max(1, window.devicePixelRatio),
        })
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.behind),
      bar: scene.add.graphics().setDepth(DEPTH.behind),
    };
  }

  destroy(): void {
    this.voicebox.destroy();
  }

  /**
   * Draws the frame from the store: the ring (moving in a round; up but still
   * while preparing, for the enemy's techniques to sit beside; hidden while it
   * talks and once it's over), the indicator's light, the enemy's shake, the
   * announcement's blips.
   */
  update(): void {
    const { store } = this;
    const { opening } = this;
    const round = store.phase === 'round';
    this.ring.setVisible(round, round || (opening.past('ignite') && !opening.over));
    // the part of the stage in view, above the controls
    this.ring.layout(this.stage.width, this.stage.viewHeight);
    this.ring.setLook(store.look);
    this.drawRingSigil(round || (opening.past('ring') && !opening.over));
    this.ring.draw(store.indicator, store.ringHits, store.clock, store.guarding, store.charging);
    this.ring.drawFlare(this.struck.angle, this.flareLeft());
    this.placeLight(this.indicatorLight, store.indicator);
    this.flareUp();
    this.floatSigil();
    // the scene before the fight has pictures of its own to look at
    this.leaves.show(!store.cutscene);
    this.leaves.update();
    this.showImpact();
    this.bendLens();
    this.shakeEnemy();
    this.blipAnnouncement();
    this.breathe();
    this.glowEyes();
    this.drawTitle();
  }

  // ---- the opening

  /**
   * Moves the opening on (`OPENING`): dark, the enemy's technique lights the
   * stage, the ring draws itself, the indicator catches fire. True as it ends: the fight starts.
   */
  open(ms: number): boolean {
    return !this.opening.over && this.openWith(this.opening.step(ms));
  }

  /** Cuts the opening short. True if there was some left. */
  skipOpening(): boolean {
    return !this.opening.over && this.openWith(this.opening.skip());
  }

  private openWith(beats: readonly OpeningBeat[]): boolean {
    const { fx, scene } = this;
    const { sounds, flame } = OPENING;
    for (const beat of beats) {
      if (beat === 'technique') {
        fx.setMood(BATTLE_MOOD, { fade: OPENING.lightMs });
        // light from behind the enemy, outlining it (it stops with the scene): its technique's own, if that has a shape
        if (this.sigil) this.sigil.form();
        else fx.play(RIM_FX, { duration: 'infinite' });
        scene.sound.play(sounds.technique);
        this.shakeFor(OPENING.shake);
      } else if (beat === 'ring') {
        scene.sound.play(sounds.ring);
      } else if (beat === 'ignite') {
        this.ignitedAt = scene.time.now;
        this.indicatorLight.on = true;
        this.juice(IGNITE_JUICE, this.ring.placeAt(this.store.indicator, 0));
        scene.sound.play(sounds.ignite);
        scene.sound.play(flame.key, { name: 'ignite', start: 0, duration: flame.seconds, config: { volume: flame.volume } });
      }
    }
    return beats.includes('fight');
  }

  /** The indicator's light, brightest as it catches. */
  private flareUp(): void {
    const left = Phaser.Math.Clamp(1 - (this.scene.time.now - this.ignitedAt) / IGNITE_FLARE.ms, 0, 1);
    this.indicatorLight.intensity = INDICATOR_LIGHT.intensity * (1 + IGNITE_FLARE.share * left);
  }

  /** The sigil round the ring: it draws itself each time the ring comes up. */
  private drawRingSigil(up: boolean): void {
    const { ring, ringSigil } = this;
    ringSigil.drawn = up ? Math.min(ringSigil.drawn + this.scene.game.loop.delta / RING_SIGIL.drawMs, 1) : 0;
    ringSigil.place(ring.x, ring.y, ring.radius, up);
  }

  /** The enemy's technique behind it: whole while it's standing, in pieces while it's staggered, and for good once it's beaten. */
  private floatSigil(): void {
    const { sigil } = this;
    if (!sigil) return;
    if (this.store.staggered || this.store.result === 'won') sigil.shatter();
    else if (this.opening.past('technique')) sigil.form();
    sigil.update();
  }

  /** The enemy's eyes glow while it channels a cast, brighter as it nears. Nothing else on the stage changes. */
  private glowEyes(): void {
    // and when its eyes light up (`#glow`), until the opening does it
    if (this.store.cutscene && !this.opening.past('eyes')) return;
    const { ringHits, clock, phase } = this.store;
    const channel = phase === 'round' ? castChannel(ringHits, clock) : null;
    // and as its technique takes shape, in the dark
    if (this.opening.past('eyes') && !this.opening.past('ignite')) this.stage.setGlow(1);
    else this.stage.setGlow(channel === null ? 0 : CAST_GLOW_FROM + (1 - CAST_GLOW_FROM) * channel);
  }

  /** Starts an impact frame at the biggest of these moments, if one calls for it (a stagger over the blow that caused it). */
  private startImpact(events: readonly DuelEvent[]): void {
    const { impact, stage } = this;
    if (!impact || this.fx.reducedMotion) return;
    const event = events.find(({ kind }) => kind === 'stagger') ?? events.find((e) => impactOf(e) !== null);
    const look = event && impactOf(event);
    if (!look || !this.impactState.start(IMPACT, this.scene.time.now)) return;
    // it's the flash: one from the moment's own FX would fill the frame with paper
    this.scene.cameras.main.flashEffect.reset();
    const arc = event.kind === 'strike' ? event.arc : event.kind === 'magic' ? event.at : null;
    const at = arc ? this.ring.placeAt(arc.angle, 0) : this.ringCentre();
    impact.aim(at.x * stage.width, at.y * stage.viewHeight, { ...IMPACT.looks[look], cutoff: IMPACT.cutoff });
  }

  /** Shows the impact frame's beat, if one is up. */
  private showImpact(): void {
    if (!this.impact) return;
    const beat = this.impactState.beat(IMPACT, this.scene.time.now);
    this.impact.active = beat !== null;
    this.impact.flipped = beat === 'flip';
  }

  /** Bends the stage round the ring as a charge builds. It springs back on the scene's clock, through the blow's hit-stop. */
  private bendLens(): void {
    const { lens, lensState, ring, store } = this;
    // an impact frame holds it: it lets go as the color comes back
    if (!lens || this.impact?.active) return;
    const held = this.fx.reducedMotion || store.phase !== 'round' ? null : store.charging;
    lensState.step(CHARGE_LENS, held, this.scene.game.loop.delta);
    lens.x = ring.x;
    lens.y = ring.y;
    lens.radius = ring.radius * CHARGE_LENS.reach;
    lens.bend(lensState.amount);
  }

  /** The enemy tires as it's hurt, and gasps while it's staggered. */
  private breathe(): void {
    // a cutscene says how it breathes (`#breath`)
    if (this.store.cutscene) return;
    const { staggered, enemyHealth, enemyMaxHealth } = this.store;
    const tired = enemyMaxHealth > 0 && enemyHealth <= enemyMaxHealth * FIGHT_BREATH.tired;
    this.stage.setBreath(staggered ? 'heavy' : tired ? 'deep' : 'calm');
  }

  /** The enemy's name and its health bar under it, at the top of the stage (`TITLE`). */
  private drawTitle(): void {
    const { store } = this;
    const { name, bar } = this.title;
    // not until there's light to see it by
    const seen = this.opening.past('technique');
    name.setVisible(seen);
    bar.setVisible(seen);
    const x = this.stage.width / 2;
    name.setText(store.enemyName).setPosition(x, TITLE.top);
    const width = Math.min(this.stage.width * TITLE.barShare, TITLE.barMax);
    const barY = TITLE.top + name.height + TITLE.gap;
    const share = store.enemyMaxHealth ? Phaser.Math.Clamp(store.enemyHealth / store.enemyMaxHealth, 0, 1) : 0;
    bar.clear();
    const { edge } = TITLE;
    bar.fillStyle(TITLE.barEdge).fillRect(x - width / 2 - edge, barY - edge, width + edge * 2, TITLE.barHeight + edge * 2);
    bar.fillStyle(TITLE.barBack).fillRect(x - width / 2, barY, width, TITLE.barHeight);
    bar.fillStyle(TITLE.barFill).fillRect(x - width / 2, barY, width * share, TITLE.barHeight);
    const shade = Math.floor(TITLE.barHeight / 2);
    bar.fillStyle(TITLE.barShade).fillRect(x - width / 2, barY + TITLE.barHeight - shade, width * share, shade);
  }

  /** Puts a light on the ring at `angle`. */
  private placeLight(light: SceneLight, angle: number): void {
    const a = Phaser.Math.DegToRad(angle - 90);
    light.x = this.ring.x + Math.cos(a) * this.ring.radius;
    light.y = this.ring.y + Math.sin(a) * this.ring.radius;
  }

  /** How much of the last blow's flare is left, 1 to 0: held, then fading. */
  private flareLeft(): number {
    const { holdMs, fadeMs } = this.struck.look;
    const t = this.scene.time.now - this.struck.at;
    return Phaser.Math.Clamp(1 - (t - holdMs) / fadeMs, 0, 1);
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

  /** A blip in the enemy's voice for each letter of the announcement as it types out, and their mouth moves with it. */
  private blipAnnouncement(): void {
    const { enemyAction: name, announceRevealed: revealed } = this.store;
    if (name !== this.blipped.name) this.blipped = { name, letters: 0 };
    this.stage.setTalking(name !== null && revealed < name.length);
    if (!name || revealed <= this.blipped.letters) return;
    this.voicebox.blip(name[revealed - 1]);
    this.blipped.letters = revealed;
  }

  // ---- between rounds

  /**
   * The enemy shows the technique it picked between rounds (`REVEAL`): its
   * name types out at the top in its voice, then it strikes its pose (its own
   * art, so not when it's dressed as someone else, or has a rig: it stays as it is) with the pick's sound and a
   * burst at the ring's top, and goes back to its plain art. Resolves once it has.
   */
  async reveal(technique: EnemyTechniqueDef): Promise<void> {
    const { name } = technique;
    for (let letters = 1; letters <= name.length; letters++) {
      this.store.setAnnouncement(name, 'attack', letters);
      await this.wait(REVEAL.letterMs);
    }
    await this.wait(REVEAL.holdMs);
    this.scene.sound.play(SOUNDS.enemyPick);
    const pose = this.dressedAs || this.stage.rigged ? undefined : this.enemy.pose;
    if (pose) this.stage.setStill(pose, POSE_FADE_MS);
    this.juice(CAST_JUICE, this.ring.placeAt(0, 0));
    await this.wait(REVEAL.poseMs);
    this.store.setAnnouncement(null, 'attack', 0);
    if (pose) {
      this.stage.setStill(null, POSE_FADE_MS);
      await this.wait(POSE_FADE_MS);
    }
  }

  /** Resolves after `ms` on the scene's clock (it holds while the game is hidden, like everything else on the stage). */
  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  /** A round starts: no pose is left up. */
  roundStarts(): void {
    this.stage.setStill(null, POSE_FADE_MS);
  }

  // ---- moments

  /** Shows what happened: FX, flashes, shakes, sounds, popups, the pose. */
  play(events: readonly DuelEvent[]): void {
    for (const event of events) this.playOne(event);
    this.startImpact(events);
  }

  private playOne(event: DuelEvent): void {
    const { clock } = this.store;
    switch (event.kind) {
      case 'strike': {
        const juice = event.charged ? STRIKE_JUICE.charged : event.crit ? STRIKE_JUICE.crit : STRIKE_JUICE.hit;
        const big = event.crit || event.charged;
        this.blowLands(event.arc, juice, big ? FLASH.crit : FLASH.hit, big);
        this.scene.sound.play(SOUNDS.strike);
        // super armor halved it; armor took some off
        const damage = BATTLE_TEXT.popup.damage(event.damage, event.halved, event.armored);
        this.popup(event.crit ? BATTLE_TEXT.popup.crit(damage) : damage, big ? 'crit' : 'hit', this.ring.placeAt(event.arc.angle, -POPUP_INSET));
        return;
      }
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
      case 'daze':
        this.juice(STAGGER_JUICE, this.ring.placeAt(event.at.angle, 0));
        this.shakeFor(STAGGER_JUICE);
        this.stage.hurt(HURT_FACE_MS.stagger);
        this.popup(BATTLE_TEXT.popup.daze, 'broken');
        return;
      case 'stagger':
        // the announcement says it while it lasts
        this.juice(STAGGER_JUICE, this.ringCentre());
        this.shakeFor(STAGGER_JUICE);
        this.stage.hurt(HURT_FACE_MS.stagger);
        this.scene.sound.play(SOUNDS.enemyBroken);
        this.popup(BATTLE_TEXT.popup.stagger, 'broken', this.ringCentre());
        return;
      case 'stagger-end':
        this.scene.sound.play(SOUNDS.replate);
        return;
      case 'rest':
        this.scene.sound.play(SOUNDS.rest);
        return;
      case 'rest-end':
        if (event.interrupted) {
          this.scene.sound.play(SOUNDS.enemyBroken);
          this.popup(BATTLE_TEXT.popup.interrupted(event.name), 'broken');
        } else this.enemyHeals(event.healed);
        return;
      case 'interrupt':
        this.ring.flash(event.hit.angle, event.hit.width, FLASH.interrupt, clock);
        this.scene.sound.play(SOUNDS.interrupt);
        this.popup(BATTLE_TEXT.popup.interrupt, 'broken', this.ring.placeAt(event.hit.angle, -POPUP_INSET));
        return;
      case 'ward-break':
        this.ring.flash(event.at.angle, event.at.width, FLASH.ward, clock);
        this.scene.sound.play(SOUNDS.wardBreak);
        this.popup(BATTLE_TEXT.popup.wardBreak, 'broken', this.ring.placeAt(event.at.angle, -POPUP_INSET));
        return;
      case 'cast-hit':
        this.ring.flash(event.hit.angle, event.hit.width, FLASH.ward, clock);
        this.popup(BATTLE_TEXT.popup.castHit(event.threshold - event.taken), 'block', this.ring.placeAt(event.hit.angle, -POPUP_INSET));
        return;
      case 'cast':
        this.scene.sound.play(SOUNDS.cast);
        return;
      case 'technique':
        // the slot shows it's up
        this.scene.sound.play(SOUNDS.castReady);
        this.popup(BATTLE_TEXT.popup.technique(event.name), 'parry');
        return;
      case 'disable':
        this.scene.sound.play(SOUNDS.fizzle);
        this.popup(BATTLE_TEXT.popup.disabled(event.name), 'broken');
        return;
      case 'cast-ready':
        // the slot shows it, glowing
        this.scene.sound.play(SOUNDS.castReady);
        return;
      case 'fizzle':
        this.scene.sound.play(SOUNDS.fizzle);
        this.popup(BATTLE_TEXT.popup.fizzle, 'broken');
        return;
      case 'magic':
        for (const arc of event.arcs) this.ring.flash(arc.angle, arc.width, FLASH.plate, clock);
        this.blowLands(event.at, SUNDER_JUICE, FLASH.interrupt, true);
        this.popup(BATTLE_TEXT.popup.magic(event.damage), 'crit', this.ring.placeAt(event.at.angle, -POPUP_INSET));
        return;
      case 'replate':
        if (!event.arc) return;
        if (event.curse) {
          // its sigil shows on the ring through the store; the HUD it marks, through the store too
          this.ring.flash(event.arc.angle, event.arc.width, CURSE_COLORS[event.curse], clock);
          this.scene.sound.play(SOUNDS.curse);
          this.popup(BATTLE_TEXT.popup.curse[event.curse], 'broken', this.ring.placeAt(event.arc.angle, -POPUP_INSET));
          return;
        }
        this.ring.flash(event.arc.angle, event.arc.width, FLASH.plate, clock);
        this.scene.sound.play(SOUNDS.replate);
        this.popup(BATTLE_TEXT.popup.replate, 'block', this.ring.placeAt(event.arc.angle, -POPUP_INSET));
        return;
      case 'enemy-heal':
        this.scene.sound.play(SOUNDS.rest);
        this.enemyHeals(event.heal);
        return;
      case 'turn':
        // the cut doubles back: a flash where it was and where it is now
        this.ring.flash(event.from, event.hit.width, FLASH.parry, clock);
        this.ring.flash(event.hit.angle, event.hit.width, FLASH.hurt, clock);
        this.scene.sound.play(SOUNDS.turn);
        return;
      case 'miss':
        this.popup(BATTLE_TEXT.popup.miss, 'miss');
        this.scene.sound.play(SOUNDS.miss);
        return;
      case 'evade':
        this.answer(event.hit, DEFEND_JUICE.evade, event.crit ? FLASH.crit : FLASH.evade, BATTLE_TEXT.popup.evade(event.crit), 'avoid');
        return;
      case 'hurt':
        // a blow Block only took some off still hurts, and says how much
        this.takeHit(event.hit, event.damage === 0, event.damage === 0 ? BATTLE_TEXT.popup.blocked : BATTLE_TEXT.popup.hurt(event.damage));
        if (event.damage > 0) this.stage.landed(LANDED_FACE_MS);
        return;
      case 'cut':
        this.answer(event.hit, DEFEND_JUICE.evade, FLASH.crit, BATTLE_TEXT.popup.cut(event.damage), 'crit');
        this.stage.hurt(HURT_FACE_MS.hit);
        this.scene.sound.play(SOUNDS.strike);
        return;
      case 'held':
        this.takeHit(event.hit, true, BATTLE_TEXT.popup.held(event.damage));
        return;
      case 'settled':
        // cancelled whole, the HP bar's held part just goes
        if (event.damage > 0) this.popup(BATTLE_TEXT.popup.hurt(event.damage), 'hurt');
        return;
      case 'ward':
        // the slot shows it's up
        this.scene.sound.play(SOUNDS.guard);
        this.popup(BATTLE_TEXT.popup.ward, 'parry');
        return;
      case 'quicken':
      case 'burnout':
        // the slots show it (the casts' fills jump; the Techniques go out): a sound says it
        this.scene.sound.play(event.kind === 'quicken' ? SOUNDS.cast : SOUNDS.fizzle);
        return;
      case 'crack':
        for (const arc of event.arcs) this.ring.flash(arc.angle, arc.width, FLASH.plate, clock);
        this.scene.sound.play(SOUNDS.enemyBroken);
        this.popup(BATTLE_TEXT.popup.crack, 'broken');
        return;
      case 'poison':
      case 'bleed':
        // quiet: it comes every couple of seconds, or with every blow
        this.popup(BATTLE_TEXT.popup.damage(event.damage, false, 0), 'heal', this.ringCentre());
        return;
      case 'thorns-back':
        // on the enemy, not the arc: the hurt's own popup is there
        this.shakeFor(STRIKE_JUICE.hit);
        this.stage.hurt(HURT_FACE_MS.hit);
        this.popup(BATTLE_TEXT.popup.damage(event.damage, false, 0), 'avoid', this.ringCentre());
        return;
      case 'warded':
        this.takeHit(event.hit, true, BATTLE_TEXT.popup.warded);
        return;
      case 'block':
      case 'grit':
        this.scene.sound.play(SOUNDS.guard);
        return;
      case 'charge':
        this.scene.sound.play(SOUNDS.charge);
        return;
      case 'sprint':
        this.scene.sound.play(SOUNDS.sprint);
        return;
      case 'hold-end':
        this.scene.sound.play(SOUNDS.uncommit);
        return;
      case 'ready':
      case 'swing':
        this.scene.sound.play(SOUNDS.commit);
        return;
      case 'switch':
        this.scene.sound.play(SOUNDS.uncommit);
        return;
      case 'thorns':
        this.scene.sound.play(SOUNDS.thorns);
        this.popup(BATTLE_TEXT.popup.thorns, 'hurt');
        return;
      case 'exhausted':
        this.scene.sound.play(SOUNDS.overspent);
        this.popup(BATTLE_TEXT.popup.exhausted, 'hurt');
        return;
      case 'locked':
        this.scene.sound.play(SOUNDS.overspent);
        return;
      case 'end':
        return;
      case 'announce':
        // a draw: the sheathe, then silence until it's out
        if (event.attack.hiddenMs) this.scene.sound.play(SOUNDS.sheathe);
        return;
      case 'hits':
        // shown through the store: the announcement, the hits on the ring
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

  /** A moment's FX at a point (fractions of the stage in view, above the controls; FX are placed on the whole of it), and its sound, if it has them. */
  private juice(juice: Juice, at: { x: number; y: number }): void {
    if (juice.fx) this.fx.play(juice.fx, { at: { stage: [at.x, (at.y * this.stage.viewHeight) / this.stage.height] } });
    if (juice.sound) this.scene.sound.play(juice.sound);
  }

  private shakeFor(juice: Juice): void {
    if (!juice.shakePx || !juice.shakeMs) return;
    this.shake.at = this.scene.time.now;
    this.shake.ms = juice.shakeMs;
    this.shake.px = juice.shakePx;
  }

  /** A blow that lands on the enemy: the arc flashes, the enemy shakes, and it leaves a flare on the ring where the indicator was (longer for a `big` one). */
  private blowLands(arc: Arc, juice: Juice, flash: number, big: boolean): void {
    this.struck = { at: this.scene.time.now, angle: this.store.indicator, look: big ? HIT_FLARE.big : HIT_FLARE.hit };
    this.ring.flash(arc.angle, arc.width, flash, this.store.clock);
    this.juice(juice, this.ring.placeAt(arc.angle, 0));
    this.shakeFor(juice);
    this.stage.hurt(big ? HURT_FACE_MS.big : HURT_FACE_MS.hit);
  }

  /** The enemy gets HP back: the heal's FX, and how much. Nothing if it was at full health. */
  private enemyHeals(amount: number): void {
    if (amount < 1) return;
    this.juice(HEAL_JUICE, this.ringCentre());
    this.popup(BATTLE_TEXT.popup.enemyHealed(amount), 'heal', this.ringCentre());
  }

  /** Answering an attack (a parry, an evade): its arc flashes, an FX where it would have landed, the word there. */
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
   * Short text over the stage, at a point (fractions of the stage in view) or low in
   * the middle, animated by its style's motion, then gone. Drawn on top and
   * unlit, so a dark mood doesn't dim it.
   */
  private popup(text: string, style: PopupStyle, at: { x: number; y: number } = LOW_MIDDLE): void {
    const look = POPUPS[style];
    const x = at.x * this.stage.width;
    const y = at.y * this.stage.viewHeight;
    const label = this.scene.add
      .text(x, y, text, {
        fontFamily: POPUP_FONT,
        fontSize: `${look.size}px`,
        color: look.color,
        stroke: '#140a10',
        strokeThickness: 6,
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
